const importMap = {
  imports: {
    "react": "https://esm.sh/react@18.2.0",
    "react-dom": "https://esm.sh/react-dom@18.2.0",
    "three": "https://esm.sh/three@0.160.0",
    "gsap": "https://esm.sh/gsap@3.12.5",
    "framer-motion": "https://esm.sh/framer-motion@11.0.3?external=react,react-dom"
  }
};

const script = document.createElement('script');
script.type = 'importmap';
script.textContent = JSON.stringify(importMap);
document.currentScript.parentNode.insertBefore(script, document.currentScript.nextSibling);
