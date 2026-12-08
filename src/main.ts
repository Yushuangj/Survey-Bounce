import "./styles.css";

const status = document.querySelector<HTMLElement>("#game-status");

if (status) {
  status.textContent = "ready";
}
