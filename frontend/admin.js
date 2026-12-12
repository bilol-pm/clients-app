const API_URL = "http://127.0.0.1:8000";

const loginView = document.getElementById("login-view");
const bookingsView = document.getElementById("bookings-view");
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const tbody = document.getElementById("bookings-body");
const searchInput = document.getElementById("search");
const emptyMsg = document.getElementById("empty");

const SERVICE_NAMES = {
  haircut: "Haircut",
  haircut_beard: "Haircut + beard",
};

let allBookings = [];

function getToken() {
  return sessionStorage.getItem("token");
}

function showLogin() {
  bookingsView.hidden = true;
  loginView.hidden = false;
}

function showBookings() {
  loginView.hidden = true;
  bookingsView.hidden = false;
}

function authHeaders() {
  return { Authorization: `Bearer ${getToken()}` };
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginMessage.textContent = "";

  try {
    const res = await fetch(`${API_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: document.getElementById("username").value,
        password: document.getElementById("password").value,
      }),
    });

    if (res.status === 200) {
      const data = await res.json();
      sessionStorage.setItem("token", data.token);
      loginForm.reset();
      await loadBookings();
    } else if (res.status === 401) {
      loginMessage.textContent = "Wrong username or password";
    } else {
      loginMessage.textContent = "Something went wrong";
    }
  } catch (err) {
    loginMessage.textContent = "Server is not reachable";
  }
});

async function loadBookings() {
  const res = await fetch(`${API_URL}/bookings`, { headers: authHeaders() });

  if (res.status === 401 || res.status === 403) {
    sessionStorage.removeItem("token");
    showLogin();
    return;
  }

  allBookings = await res.json();
  showBookings();
  render();
}

function render() {
  const q = searchInput.value.trim().toLowerCase();
  const list = allBookings.filter((b) =>
    [String(b.id), b.client_name, b.email, b.phone].some((v) =>
      v.toLowerCase().includes(q)
    )
  );

  tbody.replaceChildren();
  emptyMsg.hidden = list.length > 0;

  for (const b of list) {
    const tr = document.createElement("tr");
    const cells = [
      b.id,
      b.client_name,
      b.phone,
      b.email,
      SERVICE_NAMES[b.service] || b.service,
      b.date,
      `${b.start_time}-${b.end_time}`,
    ];

    for (const value of cells) {
      const td = document.createElement("td");
      td.textContent = value;
      tr.appendChild(td);
    }

    const actionTd = document.createElement("td");
    const delBtn = document.createElement("button");
    delBtn.textContent = "Delete";
    delBtn.className = "danger";
    delBtn.addEventListener("click", () => deleteBooking(b));
    actionTd.appendChild(delBtn);
    tr.appendChild(actionTd);

    tbody.appendChild(tr);
  }
}

async function deleteBooking(b) {
  if (!confirm(`Delete booking #${b.id} (${b.client_name}, ${b.date} ${b.start_time})?`)) {
    return;
  }
  const res = await fetch(`${API_URL}/bookings/${b.id}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (res.status === 401 || res.status === 403) {
    sessionStorage.removeItem("token");
    showLogin();
    return;
  }
  await loadBookings();
}

searchInput.addEventListener("input", render);

document.getElementById("logout").addEventListener("click", () => {
  sessionStorage.removeItem("token");
  showLogin();
});

if (getToken()) {
  loadBookings();
} else {
  showLogin();
}