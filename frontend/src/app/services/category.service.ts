import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { AuthService } from './auth.service';

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  image?: string;
  parent?: Category;
  isActive: boolean;
  sortOrder: number;
  metadata: {
    seoTitle?: string;
    seoDescription?: string;
    seoKeywords?: string[];
  };
  createdAt: Date;
  updatedAt: Date;
  // Virtual properties
  subcategories?: Category[];
  eventsCount?: number;
  fullPath?: string;
}

export interface CategoriesResponse {
  success: boolean;
  categories: Category[];
}

export interface CategoryResponse {
  success: boolean;
  category: Category;
}

export interface CreateCategoryRequest {
  name: string;
  description: string;
  icon: string;
  color: string;
  image?: string;
  parent?: string;
  sortOrder?: number;
  metadata?: {
    seoTitle?: string;
    seoDescription?: string;
    seoKeywords?: string[];
  };
}

@Injectable({
  providedIn: 'root'
})
export class CategoryService {
  private apiUrl = 'http://localhost:3000/api/categories';

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  getCategories(asTree: boolean = false): Observable<CategoriesResponse> {
    const params: any = {};
    if (asTree) {
      params.tree = 'true';
    }
    
    return this.http.get<CategoriesResponse>(this.apiUrl, { params })
      .pipe(catchError(this.handleError));
  }

  getPopularCategories(limit: number = 10): Observable<CategoriesResponse> {
    return this.http.get<CategoriesResponse>(`${this.apiUrl}/popular`, {
      params: { limit: limit.toString() }
    }).pipe(catchError(this.handleError));
  }

  getCategory(id: string): Observable<CategoryResponse> {
    return this.http.get<CategoryResponse>(`${this.apiUrl}/${id}`)
      .pipe(catchError(this.handleError));
  }

  getCategoryBySlug(slug: string): Observable<CategoryResponse> {
    return this.http.get<CategoryResponse>(`${this.apiUrl}/slug/${slug}`)
      .pipe(catchError(this.handleError));
  }

  createCategory(categoryData: CreateCategoryRequest): Observable<CategoryResponse> {
    const headers = this.authService.getAuthHeaders();
    
    return this.http.post<CategoryResponse>(this.apiUrl, categoryData, { headers })
      .pipe(catchError(this.handleError));
  }

  updateCategory(id: string, categoryData: Partial<CreateCategoryRequest>): Observable<CategoryResponse> {
    const headers = this.authService.getAuthHeaders();
    
    return this.http.put<CategoryResponse>(`${this.apiUrl}/${id}`, categoryData, { headers })
      .pipe(catchError(this.handleError));
  }

  deleteCategory(id: string): Observable<any> {
    const headers = this.authService.getAuthHeaders();
    
    return this.http.delete(`${this.apiUrl}/${id}`, { headers })
      .pipe(catchError(this.handleError));
  }

  getCategoryTree(): Observable<Category[]> {
    return this.getCategories(true).pipe(
      map(response => response.categories),
      catchError(this.handleError)
    );
  }

  getFlatCategories(): Observable<Category[]> {
    return this.getCategories(false).pipe(
      map(response => response.categories),
      catchError(this.handleError)
    );
  }

  searchCategories(query: string): Observable<Category[]> {
    return this.http.get<Category[]>(`${this.apiUrl}/search`, {
      params: { q: query }
    }).pipe(catchError(this.handleError));
  }

  private handleError(error: any): Observable<never> {
    let errorMessage = 'An error occurred';
    
    if (error.error?.message) {
      errorMessage = error.error.message;
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    console.error('Category Service Error:', error);
    return throwError(() => new Error(errorMessage));
  }
}