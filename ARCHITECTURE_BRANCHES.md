# Architecture des Branches & Déploiement — HomiChat

Ce dépôt suit une architecture multi-branches séparant les développements par plateforme, les tests (pré-production) et la production officielle.

## Structure des 5 branches GitHub

```text
frontend-web ─────┐
frontend-mobile ──┼──►  test  (Tests & Bêta)  ──►  main  (Production Officielle)
frontend-desktop ─┘
```

| Branche | Rôle | Ce qui se déclenche automatiquement |
| :--- | :--- | :--- |
| **`frontend-web`** | Évolutions de l'application Web (`web/`) | Vérification TypeScript + build Next.js |
| **`frontend-mobile`** | Évolutions de l'application Mobile Expo (`mobile/`) | Vérification TypeScript Mobile |
| **`frontend-desktop`** | Évolutions du logiciel Windows (`desktop/`) | Compilation automatique d'un `.exe` de développement |
| **`test`** | **Branche de test / pré-production** (intégration de Web, Mobile, Desktop et Backend) | Vérification complète + génération de l'installateur `HomiChat-Setup-1.1.0.exe` téléchargeable dans l'onglet *Actions* de GitHub |
| **`main`** | **Branche de mise en production officielle** | Déploiement du Backend en ligne (`https://iqchat-backend.onrender.com`), build Web de prod et publication officielle de `HomiChat-Setup-1.1.0.exe` dans **GitHub Releases** |

---

## Flux de travail au quotidien

1. **Développer sur une plateforme** :
   ```powershell
   git checkout frontend-desktop   # ou frontend-web / frontend-mobile
   # ... modifications ...
   git commit -am "feat(desktop): ..."
   git push origin frontend-desktop
   ```
2. **Passer en phase de Test (`test`)** :
   ```powershell
   git checkout test
   git merge frontend-desktop
   git push origin test
   ```
3. **Mettre en Production (`main`) après validation des tests** :
   ```powershell
   git checkout main
   git merge test
   git push origin main
   ```

---

## Compiler le logiciel Windows `.exe` sur votre PC

À la racine `D:\Projets\HomiChat` :

```powershell
.\build-and-deploy.ps1
```

Ou uniquement pour régénérer le `.exe` sans pousser sur GitHub :

```powershell
cd D:\Projets\HomiChat\desktop
npm install
npm run dist:win
```

Le fichier à envoyer à vos testeurs se trouve dans :
`D:\Projets\HomiChat\desktop\dist\HomiChat-Setup-1.1.0.exe`
