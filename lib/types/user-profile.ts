export interface UserDeliveryProfile {
  name: string;
  phone: string;
  address: string;
  city: string;
}

export interface UserProfileRow extends UserDeliveryProfile {
  user_id: string;
  updated_at: string;
}
