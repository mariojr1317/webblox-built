import EpoxyClient from "@mercuryworkshop/epoxy-transport";
import { defaultConfigDev } from "@mercuryworkshop/scramjet";
import { Controller, ManagedPlugin } from "@mercuryworkshop/scramjet-controller";
import { bloxUrl, createBloxLaunchPlugin } from "../plugin";

const statusEl = document.querySelector<HTMLParagraphElement>("#status");
const frameEl = document.querySelector<HTMLIFrameElement>("#browser-frame");
const addressInput = document.querySelector<HTMLInputElement>("#address");
const addressForm = document.querySelector<HTMLFormElement>("#address-form");
const bloxOriginInput = document.querySelector<HTMLInputElement>("#blox-origin");
const applyOriginButton = document.querySelector<HTMLButtonElement>("#apply-origin");
const backButton = document.querySelector<HTMLButtonElement>("#back");
const forwardButton = document.querySelector<HTMLButtonElement>("#forward");
const reloadButton = document.querySelector<HTMLButtonElement>("#reload");

if (!statusEl || !frameEl || !addressInput || !addressForm || !bloxOriginInput ||
    !applyOriginButton || !backButton || !forwardButton || !reloadButton) {
  throw new Error("No se encontró un elemento requerido de la interfaz Scramjet.");
}

const HOME_URL = "https://www.roblox.com/es/home";

function setStatus(message: string): void {
  statusEl!.textContent = message;
}

function defaultBloxUrl(): string {
  const current = new URL(location.href);
  if (current.hostname.includes("-5173.")) {
    current.hostname = current.hostname.replace("-5173.", "-8080.");
  } else if (current.port) {
    current.port = "8080";
  } else {
    current.port = "8080";
  }
  current.pathname = "/blox/";
  current.search = "";
  current.hash = "";
  return current.href;
}

function getBloxBase(): string {
  const input = bloxOriginInput!.value.trim();
  if (!input) throw new Error("Escribe la dirección HTTPS del puerto 8080 de WebBlox.");
  const url = new URL(input);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("La dirección de WebBlox debe usar HTTP o HTTPS.");
  }
  url.pathname = "/blox/";
  url.search = "";
  url.hash = "";
  return url.href;
}

function wispForBloxBase(base: string): string {
  const url = new URL(base);
  const protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${url.host}/wisp/`;
}

function normalizeRobloxUrl(value: string): string {
  const raw = value.trim();
  const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Solo se admiten direcciones HTTP o HTTPS.");
  }
  if (url.hostname !== "roblox.com" && !url.hostname.endsWith(".roblox.com")) {
    throw new Error("Esta vista está configurada para Roblox. Usa una dirección de roblox.com.");
  }
  return url.href;
}

async function start(): Promise<void> {
  try {
    let activeBloxBase = getBloxBase();
    let activeWisp = wispForBloxBase(activeBloxBase);

    setStatus("Registrando el Service Worker de Scramjet…");
    const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    await navigator.serviceWorker.ready;

    const worker = navigator.serviceWorker.controller ?? registration.active;
    if (!worker) {
      throw new Error("Scramjet no pudo activar su Service Worker. Recarga esta pestaña y vuelve a intentarlo.");
    }

    setStatus("Conectando con el transporte Wisp…");
    const controller = new Controller({
      serviceworker: worker,
      transport: new EpoxyClient({ wisp: activeWisp }),
      scramjetConfig: defaultConfigDev,
    });
    await controller.wait();

    const launchPlugin = createBloxLaunchPlugin(ManagedPlugin, {
      url: (launch) => bloxUrl(activeBloxBase, launch, activeWisp),
      notify: (message) => setStatus(message),
    });

    const frame = controller.createFrame(frameEl, { plugins: [launchPlugin] });
    frame.go(HOME_URL);
    addressInput.value = HOME_URL;

    addressForm.addEventListener("submit", (event) => {
      event.preventDefault();
      try {
        const target = normalizeRobloxUrl(addressInput!.value);
        addressInput!.value = target;
        frame.go(target);
        setStatus("Roblox está cargando dentro de Scramjet.");
      } catch (error) {
        setStatus(error instanceof Error ? error.message : String(error));
      }
    });

    backButton.addEventListener("click", () => frame.back());
    forwardButton.addEventListener("click", () => frame.forward());
    reloadButton.addEventListener("click", () => frame.reload());
    applyOriginButton.addEventListener("click", () => {
      try {
        activeBloxBase = getBloxBase();
        activeWisp = wispForBloxBase(activeBloxBase);
        controller.setTransport(new EpoxyClient({ wisp: activeWisp }));
        setStatus(`WebBlox configurado: ${activeBloxBase}. Transporte Wisp actualizado.`);
      } catch (error) {
        setStatus(error instanceof Error ? error.message : String(error));
      }
    });

    setStatus(`Scramjet listo. Play abrirá WebBlox en ${activeBloxBase}. Permite las ventanas emergentes.`);
  } catch (error) {
    console.error("[scramjet-webblox]", error);
    setStatus(error instanceof Error ? error.message : String(error));
  }
}

bloxOriginInput.value = defaultBloxUrl();
void start();
