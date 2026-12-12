FROM node:22-alpine

WORKDIR /app
# The dev server writes temporary files next to its config, so the app user owns /app.
RUN chown node:node /app
USER node

# Installed before the code is copied, so code changes do not reinstall packages.
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

COPY --chown=node:node . .

EXPOSE 5173

CMD ["npm", "run", "dev"]
