import React, { useCallback, useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import Lenis from "lenis";
import Header from "./components/Header";
import AlcarciaRadio from "./components/AlcarciaRadio";
import Main from "./components/Main";
import Footer from "./components/Footer";
import RadioPage from "./components/RadioPage";
import { RadioProvider } from "./radio/RadioContext";

import "./assets/stylesheets/base.scss";

const RADIO_PATH = "/radio";

function isRadioSubdomain() {
  return (
    typeof window !== "undefined" &&
    (window.location.hostname === "radio.alcarcia.com" ||
      window.location.hostname.startsWith("radio."))
  );
}

function isRadioRoute() {
  if (typeof window === "undefined") return false;
  return (
    isRadioSubdomain() ||
    window.location.pathname === RADIO_PATH ||
    window.location.pathname === `${RADIO_PATH}/`
  );
}

function App() {
  const [onRadioPage, setOnRadioPage] = useState(isRadioRoute);
  const radioHost = isRadioSubdomain();

  useEffect(() => {
    const lenis = new Lenis({ lerp: 0.1 });
    let rafId;
    function raf(time) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    document.title = onRadioPage ? "Alcaradio" : "Alcarcia";
  }, [onRadioPage]);

  useEffect(() => {
    const onPop = () => setOnRadioPage(isRadioRoute());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const openRadioPage = useCallback(() => {
    if (window.location.pathname !== RADIO_PATH) {
      window.history.pushState({ radio: true }, "", RADIO_PATH);
    }
    setOnRadioPage(true);
    window.scrollTo(0, 0);
  }, []);

  const backHome = useCallback(() => {
    if (window.location.pathname !== "/") {
      window.history.pushState({}, "", "/");
    }
    setOnRadioPage(false);
    window.scrollTo(0, 0);
  }, []);

  return (
    <RadioProvider>
      {onRadioPage ? (
        <RadioPage isRadioSubdomain={radioHost} onBackHome={backHome} />
      ) : (
        <>
          <Header radioBar={<AlcarciaRadio onOpenRadioPage={openRadioPage} />} />
          <Main />
          <Footer />
        </>
      )}
    </RadioProvider>
  );
}

ReactDOM.createRoot(document.getElementById("alcarcia")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
