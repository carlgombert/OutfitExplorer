from rembg import remove
import json
import base64
from PIL import Image
import io

def remove_bg(image):
    return remove(image)

def compress(image):
    target_quality = 30  # approx kb filesize
    if image.mode in ('RGBA', 'LA'):
        image = image.convert('RGB')
    output_buffer = io.BytesIO()

    image.save(output_buffer, format="JPEG", optimize = True, quality = target_quality)
    return output_buffer.getvalue()

def process_image(image_json):
    """
    Converts a JSON containing a base64-encoded image into a compressed binary image with no background

    Args:
        image_json (str): A JSON string containing the base64-encoded image.

    Returns:
        image_binary: the processed image binary ready to store in database
    """
    data = json.loads(image_json)

    base64_image = data["image"]

    image_bytes = base64.b64decode(base64_image)

    image = Image.open(io.BytesIO(image_bytes))
    image = remove_bg(image)

    image_binary = compress(image)

    return image_binary

def binary_to_base64(image_binary):
    base64_data = base64.b64encode(image_binary).decode('utf-8')
    return base64_data