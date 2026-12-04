# Hear Me

Hear Me is a privacy-conscious wellbeing app for Kenyan youth. It offers mood check-ins, a private journal, supportive prompts, and links to wellbeing and crisis resources. The app is a research prototype, not a clinical service.

## Run the frontend

```powershell
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The frontend uses `http://localhost:8000` as its API by default. To point it elsewhere, set `NEXT_PUBLIC_API_URL`.

Useful scripts:

```powershell
npm run lint
npm run build
npm start
```


## Design and safety

- The landing and signed-in home use a feed-inspired layout with quick links to check-ins, journaling, and support. This is a private wellbeing experience, not a public social feed.
- The theme toggle supports light and dark appearances and remembers the selected theme in local storage. Dark mode uses a neutral charcoal palette with a warm accent.
- Crisis resources are accessible from the app navigation, and research content includes a reminder that Hear Me is not a diagnosis or substitute for professional care.
- The user guide in [doc.md](./doc.md) explains the app, privacy expectations, limitations, and support guidance.


