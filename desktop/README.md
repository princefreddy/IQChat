# HomiChat Desktop (Windows `.exe`)

Application officielle Windows de **HomiChat**, connectée en temps réel au backend en ligne (`https://iqchat-backend.onrender.com`) et à la même base de données que les versions Web et Mobile.

## Prérequis
- Node.js 20+ et npm

## Générer l'installateur Windows (`HomiChat-Setup-1.1.0.exe`)

```powershell
cd desktop
npm install
npm run dist:win
```

L'installateur signé graphiquement avec le logo **HomiChat** est généré dans :
`desktop/dist/HomiChat-Setup-1.1.0.exe`

## Tester en local sans créer l'installateur

```powershell
cd desktop
npm install
npm start
```
