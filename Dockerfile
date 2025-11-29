FROM mcr.microsoft.com/playwright:v1.40.0-jammy

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install Node dependencies
RUN npm install --production

# Copy application files
COPY . .

# Expose port (HuggingFace uses 7860)
EXPOSE 7860

# Start server
CMD ["npm", "start"]
