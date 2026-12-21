//! The addresses of this PC on the local network, to show where a tablet can reach the dashboard.
//! Found from the routing table: a UDP socket "connected" to an address picks the interface that
//! would reach it, without sending any packet.

use std::net::{IpAddr, Ipv4Addr, SocketAddr, UdpSocket};

/// One address in each private range: the interface that reaches it is on that local network.
const PROBES: [Ipv4Addr; 3] = [
    Ipv4Addr::new(192, 168, 0, 1),
    Ipv4Addr::new(10, 0, 0, 1),
    Ipv4Addr::new(172, 16, 0, 1),
];

/// Whether `ip` is a private IPv4 address of a local network (192.168/16, 10/8, 172.16/12).
#[must_use]
pub fn is_private(ip: Ipv4Addr) -> bool {
    ip.is_private() && !ip.is_loopback() && !ip.is_link_local() && !ip.is_unspecified()
}

/// The private IPv4 addresses of this PC, without duplicates. No packet is sent.
#[must_use]
pub fn private_addresses() -> Vec<Ipv4Addr> {
    let mut found = Vec::new();
    for probe in PROBES {
        let Ok(socket) = UdpSocket::bind(SocketAddr::from((Ipv4Addr::UNSPECIFIED, 0))) else {
            continue;
        };
        if socket.connect(SocketAddr::from((probe, 9))).is_err() {
            continue;
        }
        if let Ok(SocketAddr::V4(local)) = socket.local_addr() {
            let ip = *local.ip();
            if is_private(ip) && !found.contains(&ip) {
                found.push(ip);
            }
        }
    }
    found
}

/// The dashboard's addresses to type on a tablet: `http://<ip>:<port>/`.
#[must_use]
pub fn dashboard_urls(port: u16) -> Vec<String> {
    private_addresses()
        .into_iter()
        .map(|ip| format!("http://{}/", SocketAddr::new(IpAddr::V4(ip), port)))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_local_network_addresses_are_private() {
        for ip in ["192.168.1.20", "10.0.0.5", "172.16.3.4", "172.31.255.1"] {
            assert!(is_private(ip.parse().unwrap()), "{ip}");
        }
        for ip in [
            "127.0.0.1",
            "169.254.1.1",
            "0.0.0.0",
            "8.8.8.8",
            "172.32.0.1",
            "100.64.0.1",
        ] {
            assert!(!is_private(ip.parse().unwrap()), "{ip}");
        }
    }

    #[test]
    fn the_addresses_found_are_private_and_unique() {
        let found = private_addresses();
        assert!(found.iter().all(|ip| is_private(*ip)));
        let mut unique = found.clone();
        unique.dedup();
        assert_eq!(unique.len(), found.len());
        for url in dashboard_urls(2943) {
            assert!(
                url.starts_with("http://") && url.ends_with(":2943/"),
                "{url}"
            );
        }
    }
}
