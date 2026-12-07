from datetime import date
from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Q


class Annonce(models.Model):
    proprietaire = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="annonces")
    titre = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    categorie = models.ForeignKey("Categorie", null=True, blank=True, on_delete=models.SET_NULL, related_name="annonces")
    ville = models.CharField(max_length=80, blank=True)
    prix_jour = models.DecimalField("prix par jour (DT)", max_digits=8, decimal_places=2)
    caution = models.DecimalField("caution (DT)", max_digits=8, decimal_places=2, default=Decimal("0"))
    active = models.BooleanField(default=True)
    vues = models.PositiveIntegerField("nombre de vues", default=0)  # US20
    date_creation = models.DateTimeField(auto_now_add=True)
    date_modification = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date_creation"]

    def __str__(self):
        return self.titre

    def periodes_bloquees(self, debut, fin):
        """US27 — périodes bloquées par le propriétaire qui croisent [debut, fin]."""
        return self.indisponibilites.filter(date_debut__lte=fin, date_fin__gte=debut)


class Indisponibilite(models.Model):
    """US27 — période où le propriétaire bloque son objet (utilisation personnelle, réparation…)."""

    annonce = models.ForeignKey(Annonce, on_delete=models.CASCADE, related_name="indisponibilites")
    date_debut = models.DateField()
    date_fin = models.DateField()
    motif = models.CharField(max_length=120, blank=True)
    date_creation = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date_debut"]
        constraints = [
            models.CheckConstraint(condition=Q(date_fin__gte=models.F("date_debut")), name="indispo_dates_ordonnees"),
        ]

    def __str__(self):
        return f"{self.annonce} indisponible du {self.date_debut} au {self.date_fin}"


class Categorie(models.Model):
    nom = models.CharField(max_length=60, unique=True)

    class Meta:
        ordering = ["nom"]

    def __str__(self):
        return self.nom


class Photo(models.Model):
    annonce = models.ForeignKey(Annonce, on_delete=models.CASCADE, related_name="photos")
    image = models.ImageField(upload_to="annonces/")
    ordre = models.PositiveIntegerField(default=0)
    date_creation = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["ordre", "id"]

    def __str__(self):
        return f"Photo {self.pk} — {self.annonce.titre}"


class Reservation(models.Model):
    class Statut(models.TextChoices):
        EN_ATTENTE = "EN_ATTENTE", "En attente"
        ACCEPTEE = "ACCEPTEE", "Acceptée"
        REFUSEE = "REFUSEE", "Refusée"
        ANNULEE = "ANNULEE", "Annulée"
        TERMINEE = "TERMINEE", "Terminée"

    annonce = models.ForeignKey(Annonce, on_delete=models.CASCADE, related_name="reservations")
    locataire = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reservations")
    date_debut = models.DateField()
    date_fin = models.DateField()
    statut = models.CharField(max_length=12, choices=Statut.choices, default=Statut.EN_ATTENTE, db_index=True)
    prix_total = models.DecimalField(max_digits=10, decimal_places=2)
    caution = models.DecimalField(max_digits=8, decimal_places=2)
    message = models.TextField("message au propriétaire", max_length=1000, blank=True)
    motif_refus = models.CharField(max_length=300, blank=True)
    annulee_par = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    date_creation = models.DateTimeField(auto_now_add=True)
    date_modification = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date_creation"]
        constraints = [
            models.CheckConstraint(condition=Q(date_fin__gte=models.F("date_debut")), name="reservation_dates_ordonnees"),
        ]

    def __str__(self):
        return f"Réservation #{self.pk} · {self.annonce} ({self.get_statut_display()})"

    # --- règles métier -------------------------------------------------------------------------

    @property
    def proprietaire(self):
        return self.annonce.proprietaire

    @staticmethod
    def nombre_jours(debut, fin):
        """Le jour de début et le jour de fin sont tous deux facturés."""
        return (fin - debut).days + 1

    @classmethod
    def calculer_prix(cls, annonce, debut, fin):
        """T21.2 — prix total = nombre de jours × prix par jour (la caution est à part)."""
        return annonce.prix_jour * cls.nombre_jours(debut, fin)

    @classmethod
    def chevauchements(cls, annonce, debut, fin, exclure=None):
        """T21.3 — réservations acceptées de l'annonce dont la période croise [debut, fin]."""
        qs = cls.objects.filter(
            annonce=annonce, statut=cls.Statut.ACCEPTEE, date_debut__lte=fin, date_fin__gte=debut
        )
        if exclure is not None:
            qs = qs.exclude(pk=exclure.pk)
        return qs

    def peut_annuler(self, user):
        """US24 — une demande en attente, ou une réservation acceptée qui n'a pas encore commencé."""
        if user.pk not in (self.locataire_id, self.annonce.proprietaire_id):
            return False
        if self.statut == self.Statut.EN_ATTENTE:
            return True
        return self.statut == self.Statut.ACCEPTEE and self.date_debut > date.today()

    def peut_terminer(self, user):
        """US26 — le propriétaire clôt une location acceptée dont la période a commencé."""
        return (
            user.pk == self.annonce.proprietaire_id
            and self.statut == self.Statut.ACCEPTEE
            and self.date_debut <= date.today()
        )


class Favori(models.Model):
    """Objet mis de côté par un membre (cœur sur l'annonce)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="favoris")
    annonce = models.ForeignKey(Annonce, on_delete=models.CASCADE, related_name="favoris")
    date_creation = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "annonce"], name="favori_unique")]
        ordering = ["-date_creation"]


class Alerte(models.Model):
    """« Préviens-moi quand une tente arrive à Sousse à moins de 30 DT » : email à chaque nouvelle annonce qui correspond."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="alertes")
    recherche = models.CharField("mots recherchés", max_length=80, blank=True)
    ville = models.CharField(max_length=80, blank=True)
    prix_max = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    categorie = models.ForeignKey(Categorie, on_delete=models.SET_NULL, null=True, blank=True)
    active = models.BooleanField(default=True)
    nb_envois = models.PositiveIntegerField(default=0)
    date_creation = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date_creation"]

    def correspond(self, annonce):
        if annonce.proprietaire_id == self.user_id or not annonce.active:
            return False
        if self.ville and self.ville.strip().casefold() not in (annonce.ville or "").casefold():
            return False
        if self.prix_max is not None and annonce.prix_jour > self.prix_max:
            return False
        if self.categorie_id and annonce.categorie_id != self.categorie_id:
            return False
        texte = f"{annonce.titre} {annonce.description}".casefold()
        mots = [m for m in self.recherche.casefold().split() if len(m) >= 3]
        return all(m in texte for m in mots)


class PhotoEtat(models.Model):
    """Photo de l'état de l'objet au départ et au retour : en cas de désaccord sur la caution, chacun a sa preuve."""

    class Moment(models.TextChoices):
        DEPART = "DEPART", "Au départ"
        RETOUR = "RETOUR", "Au retour"

    reservation = models.ForeignKey(Reservation, on_delete=models.CASCADE, related_name="photos_etat")
    auteur = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    moment = models.CharField(max_length=6, choices=Moment.choices)
    image = models.ImageField(upload_to="etats/")
    note = models.CharField(max_length=200, blank=True)
    date_creation = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["date_creation"]
