# Cloudflare & HTTPS Guide

The easiest way to get HTTPS for your **Wardrobe Organizer** app is through **Cloudflare**. It provides a free SSL certificate and a secure proxy for your server.

## Prerequisites
1.  **A Domain Name**: You need a domain (e.g., from Namecheap, GoDaddy, or Cloudflare itself).
2.  **App Running**: Your app should be built and running on your server (EC2) using `./build.sh`.

## Setup Steps

### 1. Add your Domain to Cloudflare
1.  Log in to [Cloudflare](https://dash.cloudflare.com/).
2.  Click **Add a site** and enter your domain name.
3.  Select the **Free Plan**.
4.  Cloudflare will scan your existing DNS records.

### 2. Configure DNS
1.  Add an **A Record**:
    - **Name**: `@` (or `www`)
    - **IPv4 address**: Your EC2 instance's Public IP.
    - **Proxy status**: **Proxied** (Orange cloud icon). This is critical for getting the SSL!

### 3. Update Nameservers
1.  Cloudflare will give you two custom nameservers.
2.  Go to your domain registrar (e.g., Namecheap) and replace the default nameservers with the ones from Cloudflare.
3.  Wait for propagation (can take from a few minutes to 24 hours).

### 4. Enable SSL/TLS
1.  In the Cloudflare dashboard, go to **SSL/TLS -> Overview**.
2.  Set the encryption mode to **Full** (or **Flexible** if you haven't set up internal SSL on EC2 yet). 
    - **Flexible**: Browser --(HTTPS encrypted)--> Cloudflare --(HTTP unencrypted)--> EC2.
    - **Full**: Browser --(HTTPS encrypted)--> Cloudflare --(HTTPS encrypted)--> EC2.

### 5. Final Checks
-   Visit `https://your-domain.com`.
-   You should see a green padlock! Cloudflare handles the certificate renewal automatically.
