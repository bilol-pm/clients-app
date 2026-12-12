import sqlite3
from pathlib import Path
from fastapi import FastAPI, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import datetime
from typing import Literal
from pydantic import BaseModel, Field, EmailStr
from fastapi.middleware.cors import CORSMiddleware
import os
import bcrypt
import jwt
from dotenv import load_dotenv

DB_PATH = Path(__file__).parent / "barber.db"

load_dotenv()
ADMIN_USERNAME = os.getenv("ADMIN_USERNAME")
ADMIN_PASSWORD_HASH = os.getenv("ADMIN_PASSWORD_HASH")
SECRET_KEY = os.getenv("SECRET_KEY")
app = FastAPI()
SERVICES = {"haircut": 30, "haircut_beard": 45}

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)

class BookingCreate(BaseModel):
    client_name: str = Field(min_length=1)
    email: EmailStr
    phone: str = Field(pattern=r"^\+?[0-9 ]{7,15}$")
    service: Literal["haircut", "haircut_beard"]
    date: datetime.date
    start_time: datetime.time

class LoginData(BaseModel):
    username: str
    password: str

def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("""CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        service TEXT NOT NULL,
        date TEXT NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL
    )""")
    conn.commit()
    conn.close()

init_db()

bearer = HTTPBearer()

def require_admin(creds: HTTPAuthorizationCredentials = Depends(bearer)):
    try:
        payload = jwt.decode(creds.credentials, SECRET_KEY, algorithms=["HS256"])
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return payload

def calculate_end_time(date, start_time, service):
    start = datetime.datetime.combine(date, start_time)
    end = start + datetime.timedelta(minutes=SERVICES.get(service, 30))
    return end.strftime("%H:%M")

@app.post("/bookings", status_code=201)
@app.post("/bookings", status_code=201)
def create_booking(booking: BookingCreate):
    start_time = booking.start_time.replace(tzinfo=None)
    end_time = calculate_end_time(booking.date, start_time, booking.service)

    if booking.date < datetime.date.today():
        raise HTTPException(status_code=422, detail="Date is in the past")
    if (start_time < datetime.time(10, 0)
            or start_time >= datetime.time(20, 0)
            or end_time > "20:00"):
        raise HTTPException(status_code=422, detail="Outside working hours (10:00-20:00)")

    conn = get_connection()
    cur = conn.cursor()
    cur.execute(
        "SELECT id FROM bookings WHERE date = ? AND start_time < ? AND end_time > ?",
        (booking.date.isoformat(), end_time, start_time.strftime("%H:%M")),
    )
    if cur.fetchone():
        conn.close()
        raise HTTPException(status_code=409, detail="This time is already booked")

    cur.execute(
        "INSERT INTO bookings (client_name, email, phone, service, date, start_time, end_time) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (booking.client_name, booking.email, booking.phone, booking.service,
         booking.date.isoformat(), start_time.strftime("%H:%M"), end_time),
    )
    conn.commit()
    new_id = cur.lastrowid
    conn.close()
    return {"id": new_id, "end_time": end_time}

@app.get("/bookings")
def get_bookings(admin=Depends(require_admin)):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT * FROM bookings ORDER BY date, start_time")
    bookings = cur.fetchall()
    conn.close()
    return [dict(booking) for booking in bookings]


@app.delete("/bookings/{booking_id}")
def delete__booking(booking_id: int, admin=Depends(require_admin)):
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("DELETE FROM bookings WHERE id = ?", (booking_id,))
    conn.commit()
    deleted = cur.rowcount
    conn.close()
    if deleted == 0:
        raise HTTPException(status_code=404, detail="Booking not found")
    return {"deleted": booking_id}

@app.post("/login")
def login(data: LoginData):
    user_ok = data.username == ADMIN_USERNAME
    pass_ok = bcrypt.checkpw(data.password.encode('utf-8'), ADMIN_PASSWORD_HASH.encode('utf-8'))
    if not (user_ok and pass_ok):
        raise HTTPException(status_code=401, detail="Wrong username or password")

    payload = {
        "sub": data.username,
        "exp": datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=8),
    }
    token = jwt.encode(payload, SECRET_KEY, algorithm="HS256")
    return {"token": token}


