function renderRiskBadge(category) {
  const span = document.createElement("span");
  span.className = "risk-badge " + (
    category === "High Risk"
      ? "risk-high"
      : category === "Medium Risk"
        ? "risk-medium"
        : "risk-low"
  );
  span.textContent = category;
  return span;
}

function showToastMessage(containerId, message, type = "info") {
  const box = document.getElementById(containerId);
  if (!box) return;
  box.className = `alert alert-${type === "error" ? "danger" : "success"} py-2 px-3 small`;
  box.textContent = message;
  box.classList.remove("d-none");
}
