const lisbonTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Lisbon", timeStyle: "medium"
});
const clock = document.querySelector("#clock");

function updateTime() {
  clock.textContent = lisbonTime.format(new Date());
}

updateTime();
setInterval(updateTime, 1000);
document.querySelector("#year").textContent = new Date().getFullYear();

// Offset ellipses trace a torus seen at an angle.
const orbit = document.querySelector(".orbit");
for (let angle = 0; angle < 360; angle += 5) {
  const ring = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
  ring.setAttribute("cx", "76");
  ring.setAttribute("rx", "54");
  ring.setAttribute("ry", "78");
  ring.setAttribute("transform", `rotate(-24) scale(1 .61) rotate(${angle})`);
  orbit.append(ring);
}

const views = document.querySelector(".views");
const projects = document.querySelector(".projects");
views.hidden = false;
for (const button of views.querySelectorAll("button")) {
  button.addEventListener("click", () => {
    views.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
    button.setAttribute("aria-pressed", "true");
    projects.classList.toggle("list", button.dataset.view === "list");
  });
}
