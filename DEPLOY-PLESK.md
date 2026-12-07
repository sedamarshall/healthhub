# Deploying to Health Hub's VPS (Contabo + Plesk)

This guide installs the new store on Health Hub's own server, next to the current OpenCart site, without touching the OpenCart site.

**How it fits together:**
- The store runs as its own Linux user, `healthhub`, in `/home/healthhub/healthhub-store`.
- That folder is outside every website folder, so the web server can never hand out the database, `.env` or prescriptions.
- **PM2** keeps the store running on `127.0.0.1:3010` and starts it again after a reboot.
- **Plesk's nginx** handles the domain and SSL, and passes visitors through to the store.

**The plan:**
1. Set it up on **new.healthhub.ke** first.
2. Test it there while healthhub.ke stays on OpenCart.
3. Switch healthhub.ke over (section 9). Switching back takes a few minutes.

Commands are run as **root** over SSH (or Plesk → **Tools & Settings → SSH Terminal**), unless a step says to run them as the `healthhub` user.

> The commands assume **Ubuntu or Debian**, Contabo's usual choice. Check with `cat /etc/os-release`. On AlmaLinux or Rocky, use `dnf` in place of `apt`, and follow the NodeSource steps for RPM.

---

## 1. Check the server

```bash
cat /etc/os-release | head -2
free -h                                   # memory and swap
df -h /                                   # disk: need ~3 GB free
ss -ltnp | grep ':3010 ' || echo "port 3010 is free"
```

**Building the store needs about 2 GB of memory.** If `free -h` shows less than 2 GB of free memory plus swap, add swap. This is safe on a running server:

```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## 2. Install Node.js 22, Git and PM2

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs git
npm install -g pm2
node -v        # should print v22.x
```

This doesn't change anything in Plesk or in the OpenCart site, which runs on PHP.

## 3. Create the app user and get the code

```bash
useradd -m -s /bin/bash healthhub
su - healthhub
```

**From here until section 6, run every command as `healthhub`.** The prompt shows `healthhub@…`.

```bash
git clone https://github.com/sedamarshall/healthhub.git healthhub-store
cd healthhub-store
```

If the repo is private, git asks for a username and password. Use the GitHub username, and a **personal access token** as the password (GitHub → Settings → Developer settings → Tokens).

## 4. Bring over the database and uploaded files

These files are not in GitHub. The current copy, which holds the full catalogue, reviews and the admin account, is on the preview server (aaPanel):

| On the preview server | Goes to |
|---|---|
| `/www/wwwroot/healthhub.touchinspiration.com/prisma/healthhub.db` | `/home/healthhub/healthhub-store/prisma/healthhub.db` |
| `/www/wwwroot/healthhub.touchinspiration.com/storage/` (whole folder) | `/home/healthhub/healthhub-store/storage/` |

**To copy them:**

1. On the **preview server**, stop the project first (aaPanel → Node.js Project → healthhub → Stop), so the database isn't mid-write. Then pack both:
   ```bash
   cd /www/wwwroot/healthhub.touchinspiration.com
   tar -czf /root/healthhub-move.tar.gz prisma/healthhub.db storage
   ```
   Start the preview project again afterwards.
2. On **Health Hub's server**, still as `healthhub`, fetch the file and unpack it:
   ```bash
   cd ~/healthhub-store
   scp root@<PREVIEW-SERVER-IP>:/root/healthhub-move.tar.gz .
   tar -xzf healthhub-move.tar.gz && rm healthhub-move.tar.gz
   ls -lh prisma/healthhub.db       # should be there, tens of MB
   ```
   If `scp` between the servers isn't possible, download the file through aaPanel → Files, and upload it with Plesk → Files or SFTP into `/home/healthhub/healthhub-store/`.

Copy the database **once** only. After launch, the database on this server holds the live orders; copying over it again would wipe them.

> Before launch, delete any test orders and test customer accounts in the admin (Orders, Customers).

## 5. Create `.env`

```bash
cd ~/healthhub-store
cp .env.example .env
openssl rand -hex 32          # copy the output for AUTH_SECRET
nano .env
```

Set at least the following:

```env
DATABASE_URL="file:./healthhub.db"
APP_URL="https://new.healthhub.ke"          # becomes https://healthhub.ke at switch-over (section 9)
AUTH_SECRET="<the 64-character value from openssl>"

IPAY_VENDOR_ID="..."      # Health Hub's existing iPay account
IPAY_HASH_KEY="..."
IPAY_LIVE="1"

PPB_LICENCE_NO="..."

SMTP_HOST="..."           # the mailbox that sends order emails, e.g. orders@healthhub.ke
SMTP_PORT="587"
SMTP_USER="..."
SMTP_PASS="..."
MAIL_FROM="Health Hub Chemist <orders@healthhub.ke>"
```

Notes:
- **Don't** add `DEV_ADMIN_EMAIL` or `DEV_ADMIN_PASSWORD` on this server.
- If the mailbox is hosted in **Plesk's own mail**, `SMTP_HOST` is the server's mail hostname (often `healthhub.ke` or `mail.healthhub.ke`) and `SMTP_USER` is the full email address.
- Then lock the file down:
  ```bash
  chmod 600 .env
  ```

## 6. Build and start

Still as `healthhub`:

```bash
cd ~/healthhub-store
bash scripts/deploy.sh                                   # 3-10 minutes; ends with "Build done"
pm2 start npm --name healthhub -- run start:server       # listens on 127.0.0.1:3010
pm2 save
curl -sI http://127.0.0.1:3010 | head -1                 # should print HTTP/1.1 200 OK
pm2 startup                                              # prints one command starting with "sudo env PATH=..."
exit                                                     # back to root
```

Then run, **as root**, the exact command that `pm2 startup` printed. It makes the store start again on its own after a reboot.

## 7. Point new.healthhub.ke at the store (Plesk)

1. **DNS:** add an `A` record `new` → the server's IP. This goes wherever healthhub.ke's DNS is managed: Plesk → healthhub.ke → **DNS Settings**, or the domain registrar.
2. **Subdomain:** Plesk → **Websites & Domains → Add Subdomain** → `new` on healthhub.ke. Leave the document root as offered; it stays empty.
3. **SSL:** on the subdomain → **SSL/TLS Certificates** → **Let's Encrypt** → Get it free.
4. **Hosting settings** for the subdomain:
   - Tick **Permanent SEO-safe 301 redirect from HTTP to HTTPS**.
   - Turn **PHP support off**; the store doesn't use PHP.
5. **Apache & nginx Settings** for the subdomain:
   - **Untick "Proxy mode"** (this sends requests to nginx instead of Apache).
   - Untick **"Serve static files directly by nginx"**.
   - In **Additional nginx directives**, paste:

   ```nginx
   client_max_body_size 12m;

   location ~ / {
       proxy_pass http://127.0.0.1:3010;
       proxy_http_version 1.1;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $remote_addr;
       proxy_set_header X-Forwarded-Proto $scheme;
       # The store reads the visitor's IP for its rate limits. Clear this header so nobody can fake it.
       # Delete this line ONLY if the domain is proxied through Cloudflare (orange cloud).
       proxy_set_header CF-Connecting-IP "";
       proxy_read_timeout 60s;
   }
   ```

   Click **OK**. If Plesk reports a *duplicate location "/"*, check that the line reads `location ~ /` (with the `~`), not `location /`.
6. Open **https://new.healthhub.ke**. The store should load. Sign in at `/signin` with the admin account.

## 8. Check it and test it

**Private files must not be reachable.** Every line below should print **404**:

```bash
for p in /prisma/healthhub.db /.env /backups/ /storage/prescriptions/ /.git/config; do echo "$(curl -s -o /dev/null -w '%{http_code}' https://new.healthhub.ke$p) $p"; done
```

**The port is not open to the internet.** Run this from your own PC; it should fail or time out:

```bash
curl -m 5 http://<SERVER-IP>:3010
```

**Then test the whole flow:**
1. Admin → Settings → Email → **Test connection** and **Send test**. Check the email arrives and isn't in spam.
2. Place an order and pay a small amount (e.g. KES 10) with iPay. It should move to **Processing** on its own, and the confirmation email should arrive.
3. Upload a prescription on an Rx product, then approve it as a pharmacist.
4. Mark the test order shipped, then delivered. Then cancel or delete it, and refund the KES 10 through iPay.
5. On a phone, browse, search, add to cart and check out.
6. Have Health Hub's team try the admin on new.healthhub.ke.

**Keep new.healthhub.ke out of Google** until the switch: add this line at the top of the subdomain's Additional nginx directives (section 7.5). Don't password-protect the subdomain instead, because that would also block iPay's payment confirmations.

```nginx
add_header X-Robots-Tag "noindex, nofollow" always;
```

## 9. Switch healthhub.ke to the new store

Do this at a quiet time. The domain switches in under a minute, and the old site can be brought back the same way.

1. **Back up the old site:** Plesk → healthhub.ke → **Backup & Restore** → back up the website files and databases. Nothing below deletes them, but keep a copy anyway.
2. **SSL:** make sure healthhub.ke's certificate covers both `healthhub.ke` and `www.healthhub.ke`. Plesk → **SSL/TLS Certificates** → Let's Encrypt, ticking the www option.
3. **Hosting settings** for healthhub.ke:
   - **Preferred domain:** `healthhub.ke` (sends www visitors to it).
   - **PHP support:** off. This matters: otherwise PHP would answer old `index.php?...` links instead of the store, and the automatic redirects to the new product pages would not work.
4. **Apache & nginx Settings** for healthhub.ke: untick **Proxy mode**, untick **Serve static files directly by nginx**, and paste the **same directives** as in section 7.5.
5. **On the server**, change the address the store uses for links, emails and iPay callbacks:
   ```bash
   su - healthhub
   cd ~/healthhub-store
   nano .env                       # APP_URL="https://healthhub.ke"
   bash scripts/deploy.sh          # rebuilds and restarts the store
   exit
   ```
6. **Check the switch:**
   - Open **https://healthhub.ke**: the new store should load.
   - Open an old OpenCart link, such as `https://healthhub.ke/index.php?route=product/category&path=...` from Google. It should land on the matching page of the new store.
   - Place one more small iPay order to confirm payments on the final address.
7. **Afterwards:**
   - Remove new.healthhub.ke, or keep it password-protected.
   - In **Google Search Console**, submit `https://healthhub.ke/sitemap.xml`.

**Switching back to OpenCart:**
1. On healthhub.ke, clear the Additional nginx directives.
2. Turn **Proxy mode** and **PHP support** back on.
3. Save.

The OpenCart files and database were never touched.

## 10. Security and backups

- **Firewall:**
  - Plesk → **Tools & Settings → Firewall**. Allow only SSH, HTTP/HTTPS, Plesk (8443) and mail.
  - The store's own port, 3010, only listens on 127.0.0.1, so it needs no rule.
- **Fail2Ban:** Plesk → Tools & Settings → **IP Address Banning**. Keep it switched on; it already blocks repeated bad requests.
- **Logins:**
  - Use a strong admin password for the store.
  - Turn on **two-step login** for Plesk, GitHub and Cloudflare (if used).
  - Disable root password login over SSH in favour of SSH keys, if Health Hub's admin agrees.
- **Turnstile (free CAPTCHA):**
  1. In Cloudflare, go to **Turnstile → Add site** and add `healthhub.ke`. This works even if the domain isn't on Cloudflare.
  2. Put the two keys in `.env` as `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.
  3. Run `bash scripts/deploy.sh` as `healthhub`.
- **If the domain uses Cloudflare:**
  1. Set SSL to **Full (strict)**.
  2. Remove the `CF-Connecting-IP` line from the nginx directives.
  3. Add the rate-limit rules from `DEPLOY.md` section 8.3.
- **Backups:**
  - `/home/healthhub` is **not** in Plesk's website backups. `deploy.sh` copies the database on every update. For daily copies too, run `crontab -e` as `healthhub` and add:
    ```
    15 2 * * * cd ~/healthhub-store && mkdir -p backups && cp prisma/healthhub.db backups/daily-$(date +\%a).db && tar -czf backups/storage-$(date +\%a).tar.gz storage
    ```
  - Copy `~/healthhub-store/backups/` off the server regularly, for example with Contabo's snapshots or Object Storage. Test one restore.
- **Updates:**
  - Keep Ubuntu security updates on (`apt install unattended-upgrades`).
  - Run `npm audit` monthly.

## Updating the store later

On your PC:

```powershell
git add -A; git commit -m "Describe the change"; git push
```

On the server:

```bash
su - healthhub -c "cd ~/healthhub-store && bash scripts/deploy.sh"
```

The script backs up the database, pulls the code, builds, and restarts the store through PM2.

## Troubleshooting

| Problem | Fix |
|---|---|
| **502 Bad Gateway** | The store isn't running. `su - healthhub`, then `pm2 status` and `pm2 logs healthhub --lines 50`. Usually `.env` is missing or the build wasn't run. |
| **Plesk shows its default page or the OpenCart site** | Proxy mode is still ticked, or the directives were saved on the wrong domain or subdomain. |
| **"Duplicate location" when saving the directives** | Use `location ~ /` (with `~`). |
| **Old `index.php` links show OpenCart or a PHP error** | PHP support is still on for the domain (section 9.3). |
| **"attempt to write a readonly database"** | Files were created as root. Run `chown -R healthhub:healthhub /home/healthhub/healthhub-store`, then `su - healthhub -c "pm2 restart healthhub"`. |
| **Can't sign in after the switch** | `APP_URL` must be the exact address with `https://`. Rebuild with `deploy.sh`. |
| **Build killed / out of memory** | Add swap (section 1). |
| **Image uploads fail** | `client_max_body_size 12m;` must be in the directives. |
| **Store doesn't come back after a reboot** | `pm2 startup`'s command wasn't run as root (section 6), or `pm2 save` was skipped. |
