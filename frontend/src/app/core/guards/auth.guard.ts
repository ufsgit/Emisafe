import { inject, PLATFORM_ID } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { isPlatformBrowser } from '@angular/common';
import { AuthService } from '../services/auth.service';
import { map } from 'rxjs';

export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    // Admin routes are client rendered anyway
    return false;
  }

  if (authService.isAuthenticated()) {
    return true;
  }

  if (authService.isAuthChecked()) {
    return router.createUrlTree(['/admin/login']);
  }

  // Not checked yet, check session
  return authService.checkSession().pipe(
    map(isAuth => {
      if (isAuth) {
        return true;
      }
      return router.createUrlTree(['/admin/login']);
    })
  );
};

export const adminGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return false;
  }

  if (authService.isAuthenticated()) {
    return authService.isAdmin() ? true : router.createUrlTree([authService.defaultRoute()]);
  }

  if (authService.isAuthChecked()) {
    return router.createUrlTree(['/admin/login']);
  }

  return authService.checkSession().pipe(
    map(isAuth => {
      if (!isAuth) {
        return router.createUrlTree(['/admin/login']);
      }
      return authService.isAdmin() ? true : router.createUrlTree([authService.defaultRoute()]);
    })
  );
};

export const nonExaminerGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return false;
  }

  if (authService.isAuthenticated()) {
    return authService.isExaminer() ? router.createUrlTree(['/admin/candidates']) : true;
  }

  if (authService.isAuthChecked()) {
    return router.createUrlTree(['/admin/login']);
  }

  return authService.checkSession().pipe(
    map(isAuth => {
      if (!isAuth) {
        return router.createUrlTree(['/admin/login']);
      }
      return authService.isExaminer() ? router.createUrlTree(['/admin/candidates']) : true;
    })
  );
};

export const adminLandingGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return false;
  }

  if (authService.isAuthenticated()) {
    return router.createUrlTree([authService.defaultRoute()]);
  }

  if (authService.isAuthChecked()) {
    return router.createUrlTree(['/admin/login']);
  }

  return authService.checkSession().pipe(
    map(isAuth => router.createUrlTree([isAuth ? authService.defaultRoute() : '/admin/login']))
  );
};

export const guestGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const platformId = inject(PLATFORM_ID);

  if (!isPlatformBrowser(platformId)) {
    return true;
  }

  if (authService.isAuthenticated()) {
    return router.createUrlTree([authService.defaultRoute()]);
  }

  return true;
};
