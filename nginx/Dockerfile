# ==============================================================================
# ShopScale Production Nginx Reverse Proxy & Load Balancer Dockerfile
# ==============================================================================
FROM nginx:1.25-alpine

# Set working directory
WORKDIR /etc/nginx

# Remove default boilerplate configuration
RUN rm -f /etc/nginx/conf.d/default.conf

# Copy custom Nginx configuration
COPY nginx.conf /etc/nginx/nginx.conf

# Expose HTTP port 80
EXPOSE 80

# Health check to ensure Nginx is healthy and serving requests
HEALTHCHECK --interval=10s --timeout=3s --retries=3 \
  CMD wget -q --spider http://localhost/healthz || exit 1

# Start Nginx in foreground
CMD ["nginx", "-g", "daemon off;"]
