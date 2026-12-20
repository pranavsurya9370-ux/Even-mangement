import os
import getpass
import click
from app import create_app
from app.extensions import db
from app.models.user import User

app = create_app()


@app.cli.command("init-db")
def init_db_command():
    """Create all database tables."""
    with app.app_context():
        db.create_all()
    click.echo("Database tables initialized successfully.")


@app.cli.command("create-admin")
@click.option("--name", default=None, help="Administrator full name")
@click.option("--email", default=None, help="Administrator email address")
@click.option("--password", default=None, help="Administrator password")
@click.option("--from-env", is_flag=True, help="Read ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD from environment")
def create_admin_command(name, email, password, from_env):
    """Create an administrator account without hardcoding credentials."""
    if from_env:
        name = os.getenv("ADMIN_NAME", "").strip()
        email = os.getenv("ADMIN_EMAIL", "").strip().lower()
        password = os.getenv("ADMIN_PASSWORD", "")
    else:
        name = (name or click.prompt("Admin Full Name")).strip()
        email = (email or click.prompt("Admin Email")).strip().lower()
        password = password or getpass.getpass("Admin Password (min 8 chars): ")

    if not name or not email or "@" not in email:
        click.echo("Error: Valid name and email are required.", err=True)
        raise SystemExit(1)
    if len(password) < 8:
        click.echo("Error: Password must be at least 8 characters.", err=True)
        raise SystemExit(1)

    with app.app_context():
        if User.query.filter_by(email=email).first():
            click.echo(f"Error: User with email '{email}' already exists.", err=True)
            raise SystemExit(1)
        admin = User(full_name=name, email=email, role="admin")
        admin.set_password(password)
        db.session.add(admin)
        db.session.commit()
        click.echo(f"Administrator account created for {email}.")


@app.cli.command("seed-demo")
def seed_demo_command():
    """Optional: load clearly labeled DEMO configuration and sample records for testing."""
    from app.utils.seed_demo import load_demo_data

    with app.app_context():
        load_demo_data()
    click.echo("Demo data loaded successfully (for testing only).")


if __name__ == "__main__":
    host = os.getenv("BACKEND_HOST", "127.0.0.1")
    port = int(os.getenv("BACKEND_PORT", "5000"))
    app.run(host=host, port=port, debug=app.config["DEBUG"])
