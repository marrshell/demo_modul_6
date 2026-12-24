<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    // TODO 3: Tolak request dengan 403 jika role pengguna tidak sesuai.
    public function handle(Request $request, Closure $next, string $role): Response
    {
        if ($request->user()?->role !== $role) {
            return response()->json(['message' => 'Anda tidak memiliki izin untuk mengakses fitur ini.'], 403);
        }

        return $next($request);
    }
}
