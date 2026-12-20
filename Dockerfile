FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /app
COPY pom.xml .
COPY src src
RUN mvn -B package
FROM eclipse-temurin:21-jre-noble
WORKDIR /app
COPY --from=build /app/target/smart-1.jar app.jar
USER 10001
EXPOSE 8080
CMD ["sh","-c","export DB_PASSWORD=$(cat /run/keys/db); export ADMIN_PASSWORD=${ADMIN_PASSWORD:-$(cat /run/keys/admin)}; export JWT_SECRET=$(cat /run/keys/jwt); exec java -jar app.jar"]
