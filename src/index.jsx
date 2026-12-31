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
    const HOME_TITLE = "Alcarcia - Discografía y radio online";
    const RADIO_TITLE = "Alcaradio - Radio online 24/7 de Alcarcia";
    const HOME_DESC =
      "Alcarcia (Damalga): productor español de música electrónica y cofundador de Polymorphism Records. Discografía completa (2018–2026) en ALCATAPES, Illegal Alien Records, Polymorphism Records y Global Offensive Corporation, y la radio online Alcaradio 24/7.";
    const RADIO_DESC =
      "Alcaradio: radio online 24/7 del productor Alcarcia. Suena su catálogo completo (2018–2026) y más de 60 artistas de música electrónica del compilado various artists “ceni x nawal” y las recopilaciones ALCATAPES.";

    const setMeta = (name, value) =>
      document.querySelector(`meta[name="${name}"]`)?.setAttribute("content", value);
    const setOg = (prop, value) =>
      document.querySelector(`meta[property="og:${prop}"]`)?.setAttribute("content", value);

    document.title = onRadioPage ? RADIO_TITLE : HOME_TITLE;
    setMeta("description", onRadioPage ? RADIO_DESC : HOME_DESC);
    setOg("title", onRadioPage ? RADIO_TITLE : HOME_TITLE);
    setOg("description", onRadioPage ? RADIO_DESC : HOME_DESC);
    setOg("url", onRadioPage ? "https://www.alcarcia.com/radio" : "https://www.alcarcia.com/");
    document
      .querySelector('link[rel="canonical"]')
      ?.setAttribute("href", onRadioPage ? "https://www.alcarcia.com/radio" : "https://www.alcarcia.com/");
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
