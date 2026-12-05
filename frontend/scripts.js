const API_URL = "http://127.0.0.1:8000";
const form = document.getElementById("booking-form");
const message = document.getElementById("message");

function showMessage(text, type) {
  message.textContent = text;
  message.className = type;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = {
    client_name: document.getElementById("client_name").value,
    email: document.getElementById("email").value,
    phone: document.getElementById("phone").value,
    service: document.getElementById("service").value,
    date: document.getElementById("date").value,
    start_time: document.getElementById("start_time").value,
  };

  try {
    const res = await fetch(`${API_URL}/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (res.status === 201) {
      showMessage("Booked!", "success");
      form.reset();
    } else if (res.status === 409) {
      showMessage("This time is already booked", "error");
    } else {
      const err = await res.json();
      if (typeof err.detail === "string") {
        showMessage(err.detail, "error");
      } else {
        showMessage("Please check your details", "error");
      }
    }
  } catch (error) {
    showMessage("Server is not reachable", "error");
  }
});