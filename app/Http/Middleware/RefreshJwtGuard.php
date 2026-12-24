<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Auth\RequestGuard;
use Illuminate\Support\Facades\Auth;
use LogicException;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RefreshJwtGuard
{
    public function handle(Request $request, Closure $next): Response
    {
        $guard = Auth::guard('api');

        if (!$guard instanceof RequestGuard) {
            throw new LogicException('Guard api harus menggunakan driver JWT berbasis request.');
        }

        $guard->forgetUser();
        $guard->setRequest($request);

        return $next($request);
    }
}
