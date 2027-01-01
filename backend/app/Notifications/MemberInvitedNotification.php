<?php

namespace App\Notifications;

use App\Notifications\Concerns\HasMailBranding;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class MemberInvitedNotification extends Notification {
    use HasMailBranding;

    /**
     * Get the notification's delivery channels.
     *
     * @return array<int, string>
     */
    public function via(object $notifiable): array {
        return ['mail'];
    }

    /**
     * Get the mail representation of the notification.
     */
    public function toMail(object $notifiable): MailMessage {
        $branding = $this->mailBranding();

        return (new MailMessage)
            ->subject(__('admin.invite_email_subject', ['colla' => $branding['collaName']]))
            ->view(['emails.member-invited', 'emails.member-invited-text'], [
                ...$branding,
                'registerUrl' => url('/app/register'),
            ]);
    }
}
