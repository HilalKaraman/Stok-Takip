FROM node:20-alpine

WORKDIR /app

# Bağımlılıkları kopyala ve kur
COPY package*.json ./
RUN npm install

# Kaynak kodları kopyala
COPY . .

# Port
EXPOSE 5000

# Uygulamayı başlat (nodemon ile hot-reload)
CMD ["npm", "run", "dev"]
