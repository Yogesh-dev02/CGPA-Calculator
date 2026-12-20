# Gradepath · CGPA Calculator & Target Planner

[Open Gradepath](https://yogesh-dev02.github.io/CGPA-Calculator/) · [Calculation logic](index.html)

Gradepath helps students calculate a credit-weighted CGPA and work out the SGPA they need to reach a target.

## Try a calculation

Enter two semesters with 20 credits at 8.0 and 10 credits at 9.0. The weighted total is 250 grade points across 30 credits, giving a CGPA of **8.33**. To reach 8.50 after another 20 credits, the next semester needs an SGPA of **8.75**.

## Offline use

The [web manifest](app.webmanifest) defines the installed app and icons. The [service worker](sw.js) caches the interface after the first successful load. Use localhost or HTTPS when testing offline support.

## Run locally

With Git and Python 3 installed, run the following commands.

```bash
git clone https://github.com/Yogesh-dev02/CGPA-Calculator.git
cd CGPA-Calculator
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost on port 8000](http://127.0.0.1:8000/) in your browser.

---

[Yogesh Srivastava](https://github.com/Yogesh-dev02) · [Portfolio](https://yogesh-dev02.github.io/Portfolio/)
