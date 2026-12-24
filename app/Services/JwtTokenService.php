<?php

namespace App\Services;

use App\Models\User;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;
use UnexpectedValueException;

class JwtTokenService
{
    // TODO 1: Terbitkan JWT bertanda tangan dengan identitas dan masa berlaku.
    public function issue(User $user): array
    {
        DB::table('jwt_revoked_tokens')->where('expires_at', '<=', now())->delete();

        $issuedAt = time();
        $expiresAt = $issuedAt + (int) config('jwt.ttl', 60) * 60;
        $token = JWT::encode([
            'iss' => config('app.url'),
            'sub' => (string) $user->getKey(),
            'iat' => $issuedAt,
            'exp' => $expiresAt,
            'jti' => bin2hex(random_bytes(16)),
        ], $this->secret(), 'HS256');

        return [
            'access_token' => $token,
            'token_type' => 'Bearer',
            'expires_in' => $expiresAt - $issuedAt,
        ];
    }

    public function authenticate(?string $token): ?User
    {
        $claims = $this->decode($token);

        if (
            $claims === null
            || !isset($claims->sub, $claims->jti)
            || $claims->iss !== config('app.url')
            || !ctype_digit((string) $claims->sub)
            || DB::table('jwt_revoked_tokens')->where('jti', $claims->jti)->exists()
        ) {
            return null;
        }

        return User::find($claims->sub);
    }
        public function revoke(?string $token): void
    {
        // TODO 1: Catat jti token logout agar autentikasi berikutnya menolaknya.
        $claims = $this->decode($token);

        if ($claims === null || !isset($claims->jti, $claims->exp)) {
            throw new InvalidArgumentException('Token JWT tidak valid.');
        }

        DB::table('jwt_revoked_tokens')->insert([
            'jti' => $claims->jti,
            'expires_at' => Carbon::createFromTimestamp($claims->exp),
            'created_at' => now(),
        ]);
    }

    private function decode(?string $token): ?object
    {
        if ($token === null || $token === '') {
            return null;
        }

        try {
            $claims = JWT::decode($token, new Key($this->secret(), 'HS256'));

            return $claims->iss === config('app.url') ? $claims : null;
        } catch (UnexpectedValueException|InvalidArgumentException) {
            return null;
        }
    }

    private function secret(): string
    {
        $secret = (string) config('jwt.secret');

        if ($secret === '') {
            throw new InvalidArgumentException('JWT_SECRET atau APP_KEY harus diatur.');
        }

        return $secret;
    }
}
