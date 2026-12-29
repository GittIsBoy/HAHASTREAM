pub fn required_placements(act_number: u8, is_initial: bool) -> u8 {
    if is_initial || act_number == 1 || act_number == 4 {
        5
    } else {
        1
    }
}
