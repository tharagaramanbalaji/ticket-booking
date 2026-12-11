from app.core.security import hash_password


def test_passwords_are_hashed_with_argon2():
    password_hash = hash_password("correct horse battery")

    assert password_hash.startswith("$argon2id$")
    assert "correct horse battery" not in password_hash


def test_the_same_password_gets_a_different_hash_each_time():
    assert hash_password("correct horse battery") != hash_password("correct horse battery")
