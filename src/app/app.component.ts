import { ChangeDetectorRef, Component, inject, signal } from '@angular/core';
import { Octokit } from '@octokit/core';
import { NgxIndexedDBService } from 'ngx-indexed-db';
import { FormsModule } from '@angular/forms';
import { from } from 'rxjs';

interface Release {
    text: string;
    date: string;
    withinDays: boolean;
}

@Component({
    selector: 'app-root',
    imports: [FormsModule],
    templateUrl: './app.component.html',
    styleUrl: './app.component.scss'
})
export class AppComponent {
    private readonly db = inject(NgxIndexedDBService);
    private readonly cdRef = inject(ChangeDetectorRef);

    protected readonly title = signal('github-releases');
    protected releases: Release[] = [];
    protected loadedToken: string = '';

    constructor() {
        this.db.getAll('token-store').subscribe((entries: any) => {
            if (entries[0]) {
                this.loadedToken = entries[0].token;
                this.cdRef.markForCheck();
            }
        });
    }

    protected async getReleases(pat: string): Promise<void> {
        if (!pat) return;
        this.loadedToken = pat;
        this.db
            .update('token-store', {
                id: 0,
                token: pat
            })
            .subscribe();
        const octokit = new Octokit({
            auth: pat
        });
        const watchedRepos = await octokit.request('GET /user/subscriptions', {
            headers: {
                'X-GitHub-Api-Version': '2026-03-10'
            }
        });
        watchedRepos.data.forEach(async (repo) => {
            const request = `GET /repos/${repo.full_name}/releases/latest`;
            try {
                from(
                    octokit.request(request, {
                        owner: 'OWNER',
                        repo: 'REPO',
                        headers: {
                            'X-GitHub-Api-Version': '2026-03-10'
                        }
                    })
                ).subscribe((resp) => {
                    const createdDate = new Date(resp.data.created_at);
                    const sevenDays = new Date();
                    sevenDays.setDate(sevenDays.getDate() - 7);
                    sevenDays.setHours(0, 0, 0, 0);
                    let name = '';
                    const nameRegex = new RegExp(`^v\\d\.\\d\.\\d`);
                    const nameMatch = resp.data.name.trim().match(nameRegex);
                    if (nameMatch) {
                        const urlRegex = new RegExp(`\.com\/.*?\/(.*?)\/.*\/(.*)`);
                        const urlMatch = resp.data.html_url.match(urlRegex);
                        if (urlMatch) {
                            name = `${urlMatch[1]} ${urlMatch[2]}`;
                        }
                    } else {
                        name = resp.data.name;
                    }
                    if (createdDate.getTime() > sevenDays.getTime() && createdDate.getTime() <= Date.now()) {
                        this.releases.push({ text: name, date: resp.data.created_at.split('T')[0], withinDays: true });
                    } else {
                        this.releases.push({ text: name, date: resp.data.created_at.split('T')[0], withinDays: false });
                    }
                    this.releases.sort((a, b) => b.date.localeCompare(a.date));
                    this.cdRef.markForCheck();
                });
            } catch (e) {
                console.log('r', `${repo.full_name} - No release`);
            }
        });
    }

    protected resetToken(): void {
        this.db.clear('token-store').subscribe();
        this.loadedToken = '';
    }
}
