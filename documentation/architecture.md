## Application Architecture

```mermaid
graph TD
    User([User Device]) -->|HTTPS| Cloudflare[Cloudflare DNS/Proxy]
    Cloudflare --> EC2[AWS EC2 Instance]
    
    subgraph Browser [User Browser]
        Frontend[React Frontend App]
    end

    subgraph ServerEnvironment [Application Environment]
        Backend[Express.js API]
        Socket[Socket.IO Engine]
        DB[(PostgreSQL Database)]
    end

    EC2 -->|Serve| Frontend
    Frontend <-->|REST API| Backend
    Frontend <==>|Real-time| Socket
    
    Backend <-->|SQL| DB
    Socket -->|Store Messages| DB
    Backend --- Socket
```