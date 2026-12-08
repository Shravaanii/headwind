# Put Headwind online for free (GitHub Pages)

Total cost: ₹0. Time: about 20 minutes.

Use **Way A (GitHub Desktop)**. It has no file-size or file-count limits and keeps every folder exactly as it is, including `.github`. Way B (browser upload) is there as a backup.

---

## Before you start
1. Right-click `headwind.zip` → **Extract All** → **Extract**.
2. Open the extracted folder. Inside you should see `site`, `src`, `sql`, `data`, `docs`, `.github`, `index.html`, `README.md` and `requirements.txt`.
   - If you see another `headwind` folder inside, open that one; that's the real project folder.
3. Don't put any `.zip` file inside the project folder.

## Step 1. Create an empty repository on GitHub
1. Go to **github.com** and sign in.
2. Click **+** (top right) → **New repository**.
3. **Repository name:** `headwind`. Choose **Public**. Leave "Add a README" **unticked**.
4. Click **Create repository**.

## Step 2 (Way A, recommended). Upload with GitHub Desktop
1. Download **GitHub Desktop** from `desktop.github.com`, install it, and sign in with your GitHub account.
2. **File → Clone repository** → **GitHub.com** tab → choose `headwind` → pick a local path (e.g. `Documents\GitHub\headwind`) → **Clone**.
3. **Repository → Show in Explorer** opens the cloned folder. It's empty apart from a hidden `.git` folder; leave that alone.
4. Copy **everything inside** your extracted project folder (Ctrl+A, Ctrl+C) and paste it into this cloned folder (Ctrl+V).
5. Back in GitHub Desktop, the left panel lists all the files.
6. Bottom left, **Summary:** type `First upload` → click **Commit to main**.
7. Click **Push origin** (top bar). Wait until it finishes.
8. Refresh your repo on github.com: all the folders are there, including `.github`.

## Step 2 (Way B, backup). Upload in the browser
1. On the empty repo page, click **uploading an existing file**.
2. Open your project folder, go **inside** it, press **Ctrl+A** and **drag** everything onto the page. Don't use the "choose your files" button; it can't upload folders.
3. Check the list: paths should look like `/site/index.html` and `/src/airspace.py`, **not** `/headwind/site/...`.
4. Click **Commit changes**.
5. The browser upload often drops the `.github` folder. To add it back:
   - Open `.github\workflows\monthly-refresh.yml` on your computer in Notepad → Ctrl+A → Ctrl+C.
   - On GitHub: **Add file → Create new file** → name it exactly `.github/workflows/monthly-refresh.yml` → paste → **Commit changes**.
   - If a stray `workflows` folder appeared at the top level, open the file inside it → **⋯ → Delete file** → commit.

## Step 3. Turn on GitHub Pages
1. In the repo, click **Settings** → **Pages** (left menu).
2. **Source:** Deploy from a branch. **Branch:** `main`, folder `/ (root)` → **Save**.
3. Wait 2–3 minutes and refresh the page. It shows **"Your site is live at https://shravaanii.github.io/headwind/"**.
4. The `index.html` in the main folder is a copy of `site/index.html`, so the site opens straight away.

## Step 4. Check it
Open `https://shravaanii.github.io/headwind/` on your laptop and on your phone. Check:
- the headline and the four numbers at the top
- the crisis chart changes as you scroll past the four steps
- the control chart buttons (IndiGo / Air India Group / Akasa Air) work
- the airspace map draws
- in **Query the data**, an example button returns a table

## Step 5 (optional). Turn on the monthly auto-update
1. **Settings → Actions → General → Workflow permissions** → **Read and write permissions** → **Save**.
2. **Actions** tab → **Monthly data refresh** → **Run workflow** to test it once.
3. From then on it runs every Monday: it checks for a new DGCA report, and when one appears it rebuilds the data, the forecast, the brief and the site, and commits the changes.
4. Once a month, open the **Actions** tab and check for a green ✅. GitHub pauses scheduled jobs in repos with no activity for 60 days; if you see "enable workflow", click it.

## If something goes wrong
- **"Yowza, that's a big file":** something bigger than 25 MB slipped into the folder (usually a `.zip`). In File Explorer, search the project folder for `size:>20MB`, delete what shows up, and try again. Or use Way A, which has no such limit.
- **404 page:** wait 2 more minutes. Check that Step 3 saved `main` and `/ (root)`.
- **The README shows instead of the site:** the top-level `index.html` is missing. Upload it to the main folder.
