FROM node:20-alpine

WORKDIR /app

# Bağımlılıkları kopyala ve kur
COPY package*.json ./
RUN npm install

# Kaynak kodları kopyala
COPY . .

# Port
EXPOSE 3000

# Vite dev server'ı başlat
CMD ["npm", "run", "dev"]
