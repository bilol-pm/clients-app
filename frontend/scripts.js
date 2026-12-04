const API_URL = "http://127.0.0.1:8000";
const form = document.getElementById("booking-form");
const message = document.getElementById("message");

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

  const res = await fetch(`${API_URL}/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (res.status === 201) {
    message.textContent = "Booked!";
    form.reset();
  } else if (res.status === 409) {
    message.textContent = "This time is already booked";
  } else {
    message.textContent = "Something went wrong";
  }
});