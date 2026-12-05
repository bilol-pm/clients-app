import bcrypt
from getpass import getpass

password = getpass("Password: ").encode()
hashed = bcrypt.hashpw(password, bcrypt.gensalt())
print(hashed.decode())