FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 IRISKA_DB=/data/iriska.sqlite3
WORKDIR /app
RUN mkdir -p /data && chown 10001:10001 /data
COPY iriska.py guard.py languages.py plans.py roleplay.py stickers.py ./
USER 10001:10001
CMD ["python", "iriska.py"]
