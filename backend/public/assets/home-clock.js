/* global document */
const updateClock = () => {
  const el = document.getElementById("clock");
  if (!el) return;
  const now = new Date();
  el.innerText = now.toTimeString().split(" ")[0];
};
setInterval(updateClock, 1000);
updateClock();
