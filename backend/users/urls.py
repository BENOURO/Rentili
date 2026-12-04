from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from . import views

auth_urlpatterns = [
    path("register/", views.RegisterView.as_view(), name="register"),
    path("email-disponible/", views.EmailAvailabilityView.as_view(), name="email_available"),
    path("login/", views.LoginView.as_view(), name="login"),
    path("refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("logout/", views.LogoutView.as_view(), name="logout"),
    path("verifier-email/", views.VerifierEmailView.as_view(), name="verify_email"),
    path("verifier-email/renvoyer/", views.RenvoyerVerificationView.as_view(), name="verify_email_resend"),
    path("mot-de-passe-oublie/", views.MotDePasseOublieView.as_view(), name="password_forgot"),
    path("reinitialiser/", views.ReinitialiserView.as_view(), name="password_reset"),
    path("google/config/", views.GoogleConfigView.as_view(), name="google_config"),
    path("google/", views.GoogleLoginView.as_view(), name="google_login"),
]

users_urlpatterns = [
    path("", views.MemberListView.as_view(), name="member_list"),
    path("me/", views.MeView.as_view(), name="me"),
    path("me/preferences/", views.PreferencesView.as_view(), name="preferences"),
    path("me/resume/", views.ResumeView.as_view(), name="resume"),
    path("me/tableau/", views.TableauView.as_view(), name="tableau"),
    path("<int:pk>/", views.PublicProfileView.as_view(), name="public_profile"),
]
