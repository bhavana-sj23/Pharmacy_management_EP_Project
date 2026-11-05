# API Specification (v1)
## Shree Vinayaka Medicals & General Store

Base URL: `/api/v1`

All responses follow the consistent error and data standard:
* Successful responses return JSON with status code `200` or `201`.
* Error responses return JSON formatted as:
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable error description",
    "details": {}
  }
}
```

---

### Authentication (`/api/v1/auth`)

#### 1. Login
* `POST /api/v1/auth/login`
* Request:
  ```json
  {
    "username": "owner",
    "password": "Owner@123"
  }
  ```
* Response (`200 OK`):
  ```json
  {
    "access_token": "eyJhbGciOi...",
    "refresh_token": "eyJhbGciOi...",
    "user": {
      "id": "uuid",
      "username": "owner",
      "email": "owner@vinayakamedicals.com",
      "full_name": "Shree Vinayaka Owner",
      "role": {
        "id": "uuid",
        "name": "owner",
        "display_name": "Store Owner / Administrator"
      },
      "permissions": ["pos:read", "pos:bill:create", "..."]
    }
  }
  ```

#### 2. Refresh Token
* `POST /api/v1/auth/refresh`
* Header: `Authorization: Bearer <refresh_token>`
* Response (`200 OK`): Returns new `access_token` and updated user object.

#### 3. Current User Profile
* `GET /api/v1/auth/me`
* Header: `Authorization: Bearer <access_token>`
* Response (`200 OK`): Returns active user profile with assigned permissions.

---

### Organization & Branches (`/api/v1/organization`)

#### 1. Get Store Profile
* `GET /api/v1/organization`
* Response (`200 OK`): Returns store details (Name, Legal Name, GSTIN, DL 20B/21B, Address, Contact).

#### 2. Update Store Profile
* `PUT /api/v1/organization`
* Requires Permission: `settings:manage`
* Request: Updated store identity and statutory licence details.

#### 3. List Branches
* `GET /api/v1/organization/branches`
* Response (`200 OK`): List of active branches (`MAIN`, `WEST`, `NORTH`).

#### 4. Store Settings
* `GET /api/v1/organization/settings`
* `POST /api/v1/organization/settings`
* Requires Permission: `settings:manage`

---

### Staff & Users (`/api/v1/users`)

#### 1. List Users
* `GET /api/v1/users?page=1&per_page=50`
* Requires Permission: `users:manage`

#### 2. Create User
* `POST /api/v1/users`
* Requires Permission: `users:manage`

#### 3. List Roles & Permissions
* `GET /api/v1/users/roles`
* Response: All configured roles and permissions.

---

### Audit Logs (`/api/v1/audit-logs`)

#### 1. List Audit Logs
* `GET /api/v1/audit-logs?page=1&per_page=50&action=auth:login:success`
* Requires Permission: `audit:read`
* Response: Paginated list of immutable activity records.

