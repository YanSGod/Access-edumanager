FROM python:3.12-slim
WORKDIR /school
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt waitress==3.0.2 && useradd -m school && mkdir instance && chown school instance
COPY app.py database.py schema.sql container_app.py ./
COPY static ./static
USER school
VOLUME /school/instance
EXPOSE 8080
CMD ["waitress-serve","--listen=0.0.0.0:8080","container_app:app"]
