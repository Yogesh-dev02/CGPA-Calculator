# Gradepath · CGPA Calculator & Target Planner

[Open Gradepath](https://yogesh-dev02.github.io/CGPA-Calculator/) · [Calculation logic](index.html)

Gradepath helps students calculate a credit-weighted CGPA and work out the SGPA they need to reach a target.

## Try a calculation

Enter two semesters with 20 credits at 8.0 and 10 credits at 9.0. The weighted total is 250 grade points across 30 credits, giving a CGPA of **8.33**. To reach 8.50 after another 20 credits, the next semester needs an SGPA of **8.75**.

## Why does the required SGPA round up?

Keep the two semesters above and change the remaining credits to 6. A target of 8.50 requires 306 grade points in total (8.50 × 36). You need 56 more points across 6 credits. An SGPA of 9.33 gives only 55.98 points, so Gradepath shows **9.34**.

Use the same completed semesters to check the planner at its limits.

| Target CGPA | Remaining credits | Required SGPA | Expected result |
| --- | ---: | ---: | --- |
| 8.50 | 6 | 9.34 | Achievable |
| 8.50 | 3 | 10.17 | Out of reach. Even a 10 gives a final CGPA of 8.48 when displayed to two decimals. |
| 8.33 | 0 | — | Target met |
| 8.34 | 0 | — | Below target |

With no credits left, Gradepath compares the unrounded CGPA to the target and leaves the required SGPA blank (—).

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
