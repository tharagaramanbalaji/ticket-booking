from alembic import command


def test_migrations_can_be_undone_and_match_the_models(test_database, alembic_config):
    command.downgrade(alembic_config, "base")
    command.upgrade(alembic_config, "head")

    # Raises an error when a model has changed without a migration.
    command.check(alembic_config)
