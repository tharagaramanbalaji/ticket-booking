from argon2 import PasswordHasher

# The library's defaults follow the recommended Argon2id parameters.
_password_hasher = PasswordHasher()


def hash_password(password: str) -> str:
    return _password_hasher.hash(password)
