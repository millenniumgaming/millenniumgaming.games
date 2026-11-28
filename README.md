# Millennium Gaming website

The ZIP contains the public website, the browser editor at `/admin/`, and your Millennium Gaming banner. The three starter cards use sample cover art for Jungle Slot, Blue Fireball, and Endless Candy. Replace the artwork or add your own games in the editor. Demo URLs, gameplay videos, and the contact endpoint are blank to start.

## 1. Put the website on GitHub Pages

1. Extract the ZIP. Create a GitHub repository under your account, such as `millennium-gaming`. A public repository supports GitHub Pages on GitHub Free.
2. Upload the extracted **contents** to the repository root. Keep the folder names and include the empty `.nojekyll` file. You should see `index.html`, `admin/`, `assets/`, and `content/` at the top level. If an uploader omits `.nojekyll`, add it in GitHub using **Add file → Create new file**.
3. Under **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/ (root)**, and save. Open the Pages URL after GitHub finishes publishing. For a project repository named `millennium-gaming`, it will typically be `https://USERNAME.github.io/millennium-gaming/` before the custom domain is configured.

Use GitHub Pages for the game showcase and demo catalog. Review GitHub’s Pages usage limits before using it to run an online business or adding on-site transactions.

[GitHub Pages publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [GitHub Pages usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

## 2. Point your Namecheap domain to GitHub Pages

1. In your GitHub account settings, verify `millenniumgaming.games` under **Pages** using the TXT record GitHub gives you.
2. In the repository’s **Settings → Pages → Custom domain**, add `www.millenniumgaming.games`.
3. If Namecheap hosts your DNS, open **Domain List → Manage → Advanced DNS → Host Records**. Add the five records below. If your nameservers point somewhere else, make these changes with that DNS provider instead.

| Type | Host | Value |
| --- | --- | --- |
| CNAME | `www` | `USERNAME.github.io` |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |

Replace `USERNAME` with your actual GitHub username or organization name. Leave the repository name out of the CNAME target. Replace conflicting parking or redirect records for `@` and `www`. Keep your mail records. Once GitHub clears the DNS check and provisions the certificate, enable **Enforce HTTPS**. With both hosts configured, GitHub can redirect `millenniumgaming.games` to the `www` address.

[Namecheap’s GitHub Pages setup](https://www.namecheap.com/support/knowledgebase/article.aspx/9645/2208/how-do-i-link-my-domain-to-github-pages/) · [GitHub’s domain setup](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) · [GitHub’s domain verification guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages)

## 3. Edit and publish in your browser

Open `/admin/` on your Pages URL, or go to `https://www.millenniumgaming.games/admin/` after DNS is active.

- Under **Site settings**, edit your homepage text and upload a replacement banner.
- Use **Add game** to create a game card. Set its title, cover, description, playable URL, YouTube link, and whether to show a licensing button. Use **Move up** and **Move down** to set the catalog order or uncheck **Show in public library** to save a game for later.
- **Save draft** saves to this browser. **Preview draft** opens the site with your draft content. Drafts saved on the default GitHub hostname stay with that hostname. Publish them before moving to your custom domain if you want them to carry over.
- **Publish** commits your text and uploaded images to GitHub together. Pages then serves the new version once its deployment completes.

For publishing, create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new). Choose your account as the resource owner, select only this website repository, and give it **Contents → Read and write**. In the editor, enter your repository as `USERNAME/millennium-gaming`, your Pages branch (usually `main`), and the token. The editor sends it directly to the GitHub API during the session. Keep it out of the repository and paste it only into your trusted copy of the editor. The static editor page can be opened by visitors, but publishing requires repository write access.

If GitHub says the content changed since you opened a draft, keep a copy of your edits before using **Load from GitHub**. This loads the latest branch version so you can reapply your changes. The editor never force-pushes.

[GitHub token setup](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) · [GitHub REST Git database](https://docs.github.com/en/rest/git)

## 4. Add playable games and gameplay videos

| What you have | What to enter in the editor |
| --- | --- |
| Regular itch.io project link | Paste it into **External play link**. The button opens the itch.io game in a new tab. |
| itch.io playable iframe provided for your game | Paste its URL or iframe into **Playable game URL or iframe code** and add the regular project URL as the fallback. Test on your site because the provider controls whether the game can be embedded. itch.io’s regular widget links to a web game’s project page. |
| Browser game files you want to host with this site | Extract the complete HTML5 export to `games/YOUR-GAME/` in GitHub. Keep the folders and assets together. Enter `games/YOUR-GAME/index.html` into **Playable game URL or iframe code**. |
| Game hosted on a separate service | Use the HTTPS URL for the running game. The host must allow embedding on your domain. Add an external play URL as a fallback if needed. |
| A public or unlisted YouTube gameplay clip | Paste the YouTube link into **YouTube gameplay URL**. Allow embedding in YouTube’s video settings. |

Pick the game’s actual **Game player shape**. Test the live game in its iframe and via the new-tab link, especially on mobile. Host game builds you control.

[itch.io HTML5 uploads](https://itch.io/docs/creators/html5) · [itch.io widgets](https://itch.io/docs/creators/widget) · [YouTube embeds](https://support.google.com/youtube/answer/171780)

## 5. Activate licensing email delivery

1. Create the inbox you want to receive inquiries, for example `licensing@millenniumgaming.games`.
2. Create a [Formspree](https://formspree.io/) form and set that inbox as the delivery address. Complete the email verification as prompted.
3. In **Site settings**, paste the Formspree endpoint (for example, `https://formspree.io/f/YOUR_FORM_ID`) into **Formspree form ID or URL** and publish. Add the optional public email only if you want it displayed on the site.
4. Submit a test inquiry from the live site and confirm it arrives. When someone clicks **Inquire about licensing** on a game card, the form preselects that title and includes it in the submission. The general contact form accepts inquiries without a specific title.

The submit button activates once the endpoint is configured. The editor preview disables delivery so you can test the layout without sending email.

[Formspree delivery email settings](https://help.formspree.io/articles/form-and-project-settings/changing-a-form-email-address/)

## Local preview

Serve the extracted folder over HTTP. With Python installed, open a terminal in that folder and run `python -m http.server 8000` (or `py -m http.server 8000` on Windows). Visit `http://localhost:8000/` and `http://localhost:8000/admin/`. Draft storage is separate for each hostname.
