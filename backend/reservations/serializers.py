from datetime import date, timedelta

from rest_framework import serializers

from django.utils import timezone

from .models import Alerte, Annonce, Categorie, Indisponibilite, Photo, PhotoEtat, Reservation

DUREE_MAX = 90  # jours


class MembreSerializer(serializers.Serializer):
    """Identité publique d'un membre (jamais l'email ni le téléphone)."""

    id = serializers.IntegerField()
    display_name = serializers.CharField()
    initials = serializers.CharField()
    city = serializers.CharField()
    verifie = serializers.BooleanField(source="email_verified", read_only=True)  # badge « Vérifié »


class CategorieSerializer(serializers.ModelSerializer):
    class Meta:
        model = Categorie
        fields = ["id", "nom"]


class PhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Photo
        fields = ["id", "image", "ordre"]


class AnnonceSerializer(serializers.ModelSerializer):
    proprietaire = MembreSerializer(read_only=True)
    categorie = CategorieSerializer(read_only=True)
    categorie_id = serializers.PrimaryKeyRelatedField(
        source="categorie", queryset=Categorie.objects.all(), required=False, allow_null=True, write_only=True
    )
    photos = PhotoSerializer(many=True, read_only=True)
    libre_aujourdhui = serializers.SerializerMethodField()

    class Meta:
        model = Annonce
        fields = [
            "id", "titre", "description", "categorie", "categorie_id", "ville",
            "prix_jour", "caution", "active", "proprietaire", "photos", "date_creation", "date_modification",
            "libre_aujourdhui",
        ]
        read_only_fields = ["active", "proprietaire", "date_creation", "date_modification"]

    def get_libre_aujourdhui(self, annonce):
        """Badge « Disponible aujourd'hui » : aucune location acceptée ni période bloquée ce jour-là.
        Les listes calculent l'information en une requête (annotations occupe_auj / bloque_auj)."""
        if hasattr(annonce, "occupe_auj"):
            return not (annonce.occupe_auj or annonce.bloque_auj)
        jour = timezone.localdate()
        return not (Reservation.chevauchements(annonce, jour, jour).exists() or annonce.periodes_bloquees(jour, jour).exists())

    def validate_titre(self, value):
        if not value.strip():
            raise serializers.ValidationError("Le titre est obligatoire.")
        return value.strip()

    def validate_prix_jour(self, value):
        if value < 0:
            raise serializers.ValidationError("Le prix par jour doit être positif.")
        return value

    def validate_caution(self, value):
        if value < 0:
            raise serializers.ValidationError("La caution doit être positive.")
        return value

    def validate(self, attrs):
        if self.instance is None and not attrs.get("description", "").strip():
            raise serializers.ValidationError({"description": ["La description est obligatoire."]})
        if self.instance is None and not attrs.get("ville", "").strip():
            raise serializers.ValidationError({"ville": ["La ville est obligatoire."]})
        return attrs

    def create(self, validated_data):
        return Annonce.objects.create(proprietaire=self.context["request"].user, **validated_data)


class IndisponibiliteSerializer(serializers.ModelSerializer):
    """US27 — période bloquée par le propriétaire."""

    class Meta:
        model = Indisponibilite
        fields = ["id", "date_debut", "date_fin", "motif"]

    def validate(self, data):
        if data["date_fin"] < data["date_debut"]:
            raise serializers.ValidationError({"date_fin": ["La date de fin doit être après la date de début."]})
        if data["date_fin"] < date.today():
            raise serializers.ValidationError({"date_fin": ["Cette période est déjà passée."]})
        annonce = self.context["annonce"]
        if Reservation.chevauchements(annonce, data["date_debut"], data["date_fin"]).exists():
            raise serializers.ValidationError(
                {"non_field_errors": ["Une réservation acceptée existe déjà sur cette période : annulez-la d'abord."]}
            )
        if annonce.periodes_bloquees(data["date_debut"], data["date_fin"]).exists():
            raise serializers.ValidationError({"non_field_errors": ["Cette période chevauche une période déjà bloquée."]})
        return data


class AnnonceDetailSerializer(AnnonceSerializer):
    periodes_reservees = serializers.SerializerMethodField()
    periodes_bloquees = serializers.SerializerMethodField()
    avis_resume = serializers.SerializerMethodField()

    class Meta(AnnonceSerializer.Meta):
        fields = AnnonceSerializer.Meta.fields + ["periodes_reservees", "periodes_bloquees", "avis_resume", "vues"]

    def get_periodes_bloquees(self, annonce):
        """US27 — périodes bloquées par le propriétaire (affichées dans le calendrier)."""
        qs = annonce.indisponibilites.filter(date_fin__gte=date.today())
        return IndisponibiliteSerializer(qs, many=True).data

    def get_avis_resume(self, annonce):
        """US19 — ce que disent les locataires : note moyenne et répartition des sentiments."""
        from django.db.models import Avg

        from GestionDesAvis.models import Avis
        from ia.sentiment import resume

        qs = Avis.objects.filter(annonce_id=annonce.pk, statut="PUBLIE")
        moyenne = qs.aggregate(m=Avg("note"))["m"]
        return {**resume(qs), "note_moyenne": round(moyenne, 1) if moyenne else None}

    def get_periodes_reservees(self, annonce):
        """Périodes déjà acceptées, pour que le locataire choisisse des dates libres."""
        qs = annonce.reservations.filter(statut=Reservation.Statut.ACCEPTEE, date_fin__gte=date.today())
        return [{"date_debut": r.date_debut, "date_fin": r.date_fin} for r in qs.order_by("date_debut")]


class ReservationSerializer(serializers.ModelSerializer):
    annonce = AnnonceSerializer(read_only=True)
    locataire = MembreSerializer(read_only=True)
    annonce_id = serializers.PrimaryKeyRelatedField(
        source="annonce", queryset=Annonce.objects.filter(active=True), write_only=True
    )
    statut_label = serializers.CharField(source="get_statut_display", read_only=True)
    nb_jours = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    actions = serializers.SerializerMethodField()

    class Meta:
        model = Reservation
        fields = [
            "id", "annonce", "annonce_id", "locataire", "date_debut", "date_fin", "nb_jours",
            "statut", "statut_label", "prix_total", "caution", "message", "motif_refus",
            "role", "actions", "date_creation",
        ]
        read_only_fields = ["statut", "prix_total", "caution", "motif_refus", "date_creation"]

    def get_nb_jours(self, r):
        return Reservation.nombre_jours(r.date_debut, r.date_fin)

    def _user(self):
        return self.context["request"].user

    def get_role(self, r):
        return "proprietaire" if r.annonce.proprietaire_id == self._user().pk else "locataire"

    def get_actions(self, r):
        """Ce que l'utilisateur connecté peut faire sur cette réservation (le front affiche les boutons en conséquence)."""
        user = self._user()
        est_proprio = r.annonce.proprietaire_id == user.pk
        en_attente = r.statut == Reservation.Statut.EN_ATTENTE
        return {
            "accepter": est_proprio and en_attente and r.annonce.active,
            "refuser": est_proprio and en_attente,
            "modifier": r.locataire_id == user.pk and en_attente,
            "annuler": r.peut_annuler(user),
            "terminer": r.peut_terminer(user),
        }

    # --- validation -----------------------------------------------------------------------------

    def validate(self, data):
        annonce = data.get("annonce") or self.instance.annonce
        debut = data.get("date_debut", getattr(self.instance, "date_debut", None))
        fin = data.get("date_fin", getattr(self.instance, "date_fin", None))
        user = self._user()

        if self.instance is None and annonce.proprietaire_id == user.pk:
            raise serializers.ValidationError({"annonce_id": ["Vous ne pouvez pas réserver votre propre objet."]})
        if debut < date.today():
            raise serializers.ValidationError({"date_debut": ["La date de début ne peut pas être dans le passé."]})
        if fin < debut:
            raise serializers.ValidationError({"date_fin": ["La date de fin doit être après la date de début."]})
        if fin - debut >= timedelta(days=DUREE_MAX):
            raise serializers.ValidationError({"date_fin": [f"Une location ne peut pas dépasser {DUREE_MAX} jours."]})
        if Reservation.chevauchements(annonce, debut, fin, exclure=self.instance).exists():
            raise serializers.ValidationError(
                {"non_field_errors": ["L'objet est déjà réservé sur une partie de cette période."]}
            )
        if annonce.periodes_bloquees(debut, fin).exists():  # US27
            raise serializers.ValidationError(
                {"non_field_errors": ["Le propriétaire a indiqué que l'objet n'est pas disponible sur une partie de ces dates."]}
            )
        doublon = Reservation.objects.filter(
            annonce=annonce, locataire=user, statut=Reservation.Statut.EN_ATTENTE,
            date_debut__lte=fin, date_fin__gte=debut,
        )
        if self.instance is not None:
            doublon = doublon.exclude(pk=self.instance.pk)
        if doublon.exists():
            raise serializers.ValidationError(
                {"non_field_errors": ["Vous avez déjà une demande en attente pour cet objet sur ces dates."]}
            )
        return data

    def create(self, data):
        annonce = data["annonce"]
        return Reservation.objects.create(
            **data,
            locataire=self._user(),
            prix_total=Reservation.calculer_prix(annonce, data["date_debut"], data["date_fin"]),
            caution=annonce.caution,
        )

    def update(self, r, data):
        """US25 — seules les dates et le message changent ; le prix est recalculé."""
        data.pop("annonce", None)
        for field, value in data.items():
            setattr(r, field, value)
        r.prix_total = Reservation.calculer_prix(r.annonce, r.date_debut, r.date_fin)
        r.save()
        return r


class RefusSerializer(serializers.Serializer):
    motif = serializers.CharField(max_length=300, required=False, allow_blank=True)


class AlerteSerializer(serializers.ModelSerializer):
    categorie_nom = serializers.CharField(source="categorie.nom", read_only=True, default=None)

    class Meta:
        model = Alerte
        fields = ["id", "recherche", "ville", "prix_max", "categorie", "categorie_nom", "active", "nb_envois", "date_creation"]
        read_only_fields = ["nb_envois", "date_creation"]

    def validate(self, attrs):
        # en modification partielle (ex. mettre en pause), les critères déjà enregistrés comptent
        val = lambda k, d=None: attrs.get(k, getattr(self.instance, k, d) if self.instance else d)  # noqa: E731
        if not any([(val("recherche", "") or "").strip(), (val("ville", "") or "").strip(), val("prix_max"), val("categorie")]):
            raise serializers.ValidationError("Précisez au moins un critère (mots, ville, prix ou catégorie).")
        if attrs.get("prix_max") is not None and attrs["prix_max"] < 0:
            raise serializers.ValidationError({"prix_max": ["Le budget doit être positif."]})
        return attrs


class PhotoEtatSerializer(serializers.ModelSerializer):
    auteur = MembreSerializer(read_only=True)

    class Meta:
        model = PhotoEtat
        fields = ["id", "moment", "image", "note", "auteur", "date_creation"]
        read_only_fields = ["auteur", "date_creation"]

    def validate_image(self, image):
        if image.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("La photo dépasse 5 Mo.")
        return image
