from django.db import models

# Create your models here.
class User(models.Model):
    username = models.CharField(max_length=10, primary_key=True)
    password = models.CharField(max_length=100)
    email = models.CharField(max_length=100)

    def __str__(self):
        return self.username

class Article(models.Model):
    id = models.CharField(max_length=110, primary_key=True)
    title = models.CharField(max_length=100)
    userId = models.CharField(max_length=10)
    # temporarily base64 image encoding
    image = models.BinaryField()

    def __str__(self):
        return self.title
