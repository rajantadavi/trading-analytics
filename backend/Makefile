.PHONY: format lint type test security check

format:
	python3 -m black .
	python3 -m isort .

lint:
	python3 -m flake8 .

type:
	python3 -m mypy app

test:
	python3 -m pytest tests/ -v --tb=short --import-mode=importlib

security:
	python3 -m bandit -r app/ -ll -q

check: format lint type security
