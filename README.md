# Akshay Hooda: 3D portfolio

    npm install
    npm run dev      # local
    npm run build    # static site in dist/

Live at https://akshayhooda777.github.io/. Every push to `main` builds and deploys through GitHub Actions.

| Edit this | To change |
| --- | --- |
| `src/content.ts` | jobs, projects, metrics, toolbox, Fulcrum role examples |
| `index.html` | headline, sections, SEO tags |
| `src/three/human.ts` | the character: flipping card, walk, ending |
| `src/three/avatar.ts` | mocap, gaze, blinking, hair physics |
| `src/three/scenes/` | the Fulcrum and Tarash walkthroughs |
| `src/three/props.ts` | set pieces shared by the journey and project cards |

- Resume: replace `public/Akshay_Hooda_Resume.pdf`.
- If you move to your own domain, change `og:url` and `og:image` in `index.html`.
- Reduced motion, no-WebGL fallback and automatic quality scaling are built in.
- Asset licences are in `CREDITS.md`.
