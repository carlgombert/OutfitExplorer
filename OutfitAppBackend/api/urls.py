from django.urls import path
from api.views import *

urlpatterns = [
    path('users/', get_user, name='get_user'),
    path('users/create/', create_user, name='create_user'),
    path('users/<str:pk>', user_detail, name='user_detail'),
    path('users/login/<str:pk>/<str:password>', login, name='login'),
    path('articles/add/<str:pk>/<str:password>', add_article, name='add_article'),
    path('articles/getall/<str:pk>/<str:password>', get_articles, name='get_articles'),
    path('articles/get/<str:title>/<str:pk>/<str:password>', get_article, name='get_article'),
    path('articles/delete/<str:title>/<str:pk>/<str:password>', delete_article, name='delete_article'),
]