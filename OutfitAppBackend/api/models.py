from django.db import models

# Create your models here.
class User(models.Model):
    username = models.CharField(max_length=10, primary_key=True)
    name = models.CharField(max_length=100)
    password = models.CharField(max_length=100)
    email = models.CharField(max_length=100)

    def __str__(self):
        return self.username

class Article(models.Model):
    id = models.CharField(max_length=110, primary_key=True)
    title = models.CharField(max_length=100)
    userId = models.CharField(max_length=10)
    category = models.CharField(max_length=100)
    # temporarily base64 image encoding
    image = models.CharField(max_length=100)

    def __str__(self):
        return self.title
