import { inject } from '@angular/core';
import { CanActivateFn, Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const AuthGuard: CanActivateFn = (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot
) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated) {
    // Check if route requires specific roles
    const requiredRoles = route.data?.['roles'] as string[];
    
    if (requiredRoles && requiredRoles.length > 0) {
      const currentUser = authService.currentUserValue;
      
      if (!currentUser || !requiredRoles.includes(currentUser.role)) {
        router.navigate(['/unauthorized']);
        return false;
      }
    }
    
    return true;
  }

  // Store the attempted URL for redirecting after login
  router.navigate(['/auth/login'], { 
    queryParams: { returnUrl: state.url } 
  });
  
  return false;
};