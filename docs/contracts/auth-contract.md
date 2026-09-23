Backend ↔️ Frontend Auth Contract

Base URL محليًا:

http://localhost:3000/api/v1

1. Login
   POST /auth/login

No Authorization.

Body:

{
"email": "user@company.com",
"password": "Password@123"
}

إذا المستخدم ما عليه MFA:

{
"access_token": "...",
"refresh_token": "...",
"expires_at": "...",
"session_id": "...",
"user": {
"id": "...",
"email": "user@company.com",
"full_name": "...",
"default_branch_id": null,
"must_change_password": false,
"mfa_enabled": false
}
}

الـFrontend:

→ تعتبر Login ناجح
→ تخزن Tokens حسب Auth strategy
→ تروح Dashboard

إذا Role عليها:

requires_mfa = true

الResponse:

{
"mfa_required": true,
"mfa_action": "verify",
"method": "email",
"destination": "u\*\*\*@company.com",
"challenge_token": "...",
"challenge_expires_at": "...",
"code_expires_at": "..."
}

الـFrontend ما تعتبر المستخدم Logged in لسا.

تروح لشاشة:

/mfa

وتعرض:

We've sent a 6-digit verification code to:
u\*\*\*@company.com

يعني بالنسبة لتصميمها الحالي:

QR ❌
Authenticator ❌
TOTP ❌

Email OTP ✅
6-digit input ✅
Resend Code ✅ 2. Verify Email OTP
POST /security/mfa/verify

Authorization:

Authorization: Bearer <challenge_token>

Body:

{
"code": "123456"
}

Success:

{
"access_token": "...",
"refresh_token": "...",
"expires_at": "...",
"session_id": "...",
"user": {
"id": "...",
"email": "...",
"full_name": "...",
"default_branch_id": null,
"must_change_password": false,
"mfa_enabled": true
}
}

بعدها:

→ Login اكتملت
→ Dashboard 3. Resend MFA Code
POST /security/mfa/resend

Authorization:

Authorization: Bearer <current_challenge_token>

Body:

No Body

Success:

{
"mfa_required": true,
"mfa_action": "verify",
"method": "email",
"destination": "u\*\*\*@company.com",
"challenge_token": "NEW_CHALLENGE_TOKEN",
"challenge_expires_at": "...",
"code_expires_at": "..."
}

مهم جدًا للFrontend:

بعد resend لازم تستبدل:

old challenge_token ❌

بـ:

new challenge_token ✅

وتستخدم الجديدة عند /mfa/verify.

الـResend عليه cooldown حاليًا:

60 seconds 4. Forgot Password
POST /auth/forgot-password

No Authorization.

Body:

{
"email": "user@company.com"
}

Response دائمًا Generic:

{
"success": true,
"message": "If an account exists for this email, password reset instructions will be sent."
}

حتى لو الإيميل مش موجود.

الـFrontend بعدها تعرض مباشرة:

Check your email

وهذا مطابق للشاشة اللي عندها.

ما تعرض:

Email does not exist ❌

لأسباب أمنية.

5. Reset Password Link

الإيميل بيحتوي زر:

Reset Password

والزر يفتح Frontend URL:

/reset-password?token=xxxxxxxx

الـFrontend تقرأ:

token

من Query Parameter.

6. Validate Reset Token

قبل ما تعرض Form تغيير Password، تضرب:

POST /auth/reset-password/validate

Body:

{
"token": "RESET_TOKEN"
}

إذا صالحة:

{
"valid": true
}

وقتها تعرض:

New Password
Confirm Password
Reset Password

إذا:

{
"valid": false
}

تعرض الشاشة الموجودة عندها:

Reset link is invalid or expired
Request a new reset link 7. Reset Password
POST /auth/reset-password

No Authorization.

Body:

{
"token": "RESET_TOKEN",
"new_password": "NewPassword@123"
}

confirm_password ما تنبعث للBackend.

هي فقط Frontend validation:

new_password === confirm_password

Success:

{
"success": true
}

بعدها تعرض:

Password Updated
Back to sign in

الـReset token:

Single-use ✅

يعني بعد نجاح Reset، استخدامها مرة ثانية يعطي:

400
INVALID_OR_EXPIRED_RESET_TOKEN
Password Rules

الـFrontend لازم تطبق نفس الشروط الموجودة بالBackend:

Minimum 8 characters
At least 1 uppercase letter
At least 1 lowercase letter
At least 1 number
At least 1 special character

مثال صالح:

Example@123 8. Refresh Token
POST /auth/refresh

Body:

{
"refresh_token": "..."
}

Response:

{
"access_token": "...",
"refresh_token": "NEW_REFRESH_TOKEN",
"expires_at": "...",
"session_id": "..."
}

مهم جدًا: عندنا Refresh Token Rotation.

يعني:

Refresh A
↓
يستخدم مرة
↓
يرجع Refresh B
↓
Frontend تحذف A
↓
تحفظ B

ممنوع تستخدم Refresh A مرة ثانية.

والـFrontend لازم تعمل single-flight refresh، يعني إذا عدة Requests أخذت 401 بنفس الوقت ما يعملوا كلهم Refresh بنفس اللحظة؛ Request واحدة فقط تعمل Refresh والباقي تنتظر نتيجتها.

9. Logout
   POST /auth/logout

Authorization:

Authorization: Bearer <access_token>

No Body.

Success:

{
"success": true
} 10. Logout All
POST /auth/logout-all

Authorization:

Authorization: Bearer <access_token>

No Body.

Success:

{
"success": true
}

تلغي Sessions المستخدم كلها.

أهم Error Codes للFrontend
400
Validation errors
INVALID_OR_EXPIRED_RESET_TOKEN

401
INVALID_CREDENTIALS
INVALID_MFA_CODE
MFA_CODE_EXPIRED
INVALID_MFA_CHALLENGE
SEC_SESSION_REVOKED

409
MFA_EMAIL_NOT_AVAILABLE

423
SEC_ACCOUNT_LOCKED

429
MFA_RESEND_TOO_SOON
MFA_TOO_MANY_ATTEMPTS

503
EMAIL_DELIVERY_FAILED
EMAIL_SERVICE_NOT_CONFIGURED

إذا رجع:

MFA_RESEND_TOO_SOON

ممكن كمان يرجع:

{
"retry_after_seconds": 35
}

فالFrontend تستخدمها بالCountdown.

وإذا:

INVALID_MFA_CODE

ممكن يرجع:

{
"attempts_remaining": 3
}

فتقدر تعرض للمستخدم عدد المحاولات المتبقية.

Flow النهائي للFrontend
LOGIN
│
├── Normal User
│ ↓
│ Tokens
│ ↓
│ Dashboard
│
└── requires_mfa
↓
Email OTP
↓
/mfa
↓
Verify Code
↓
Tokens
↓
Dashboard

Forgot Password:

Forgot Password
↓
Enter Email
↓
Check Your Email
↓
Reset Link
↓
Validate Token
↓
New Password
↓
Password Updated
↓
Login
